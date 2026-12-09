import { Order } from '../models/Order.js';
import { SteadfastPickupRequest } from '../models/SteadfastPickupRequest.js';
import { ApiError } from '../utils/ApiError.js';
import { dhakaToday, parseDhakaDate } from '../utils/dhaka.js';
import { getSetting } from './settingsService.js';
import { requestPickup } from './steadfastCourier.js';

/** Steadfast pickup requests (port of SteadfastPickupService.php + the SteadfastPickupRequest model). */

export async function pickupSettings() {
  const get = async (key) => String((await getSetting(key, '')) ?? '').trim();
  return {
    address_id: await get('steadfast_pickup_address_id'),
    police_station_id: await get('steadfast_pickup_police_station_id'),
    address: await get('steadfast_pickup_address'),
    contact: await get('steadfast_pickup_contact'),
  };
}

export async function isConfigured() {
  const cfg = await pickupSettings();
  return !Object.values(cfg).includes('') && /^01[3-9][0-9]{8}$/.test(cfg.contact);
}

export async function summary() {
  const cfg = await pickupSettings();
  return `${cfg.address}${cfg.contact !== '' ? ` · ${cfg.contact}` : ''}`.trim();
}

/**
 * Steadfast reports no rider/acceptance info for pickups, so the state is derived:
 * idle (nothing waiting), requested (waiting + a request in the last 24h), needed (waiting, none).
 */
export async function overview() {
  const [waiting, latest] = await Promise.all([
    Order.countDocuments({ courier: 'steadfast', status: 'processing' }),
    SteadfastPickupRequest.findOne().sort({ requestedAt: -1 }).lean(),
  ]);

  const requestedAt = latest?.requestedAt ? new Date(latest.requestedAt) : null;
  const nineToday = new Date(new Date(`${dhakaToday()}T00:00:00.000+06:00`).getTime() + 9 * 3600_000);
  const recent = Boolean(requestedAt && Date.now() - requestedAt.getTime() < 24 * 3600_000);

  return {
    state: waiting === 0 ? 'idle' : recent ? 'requested' : 'needed',
    waiting,
    requested_today: Boolean(requestedAt && dhakaToday(requestedAt) === dhakaToday()),
    // Green-button rule: requested today (Dhaka time) at or after 9:00 AM.
    requested_after_nine: Boolean(requestedAt && requestedAt >= nineToday),
    last_requested_at: requestedAt?.toISOString() ?? null,
    last_pickup_id: latest?.steadfastPickupId ?? null,
    last_estimated_qty: latest?.estimatedQty ?? null,
  };
}

const nonNull = (object) => Object.fromEntries(Object.entries(object).filter(([, v]) => v !== null && v !== undefined));

/**
 * Single write path for both sources (our API call and Steadfast's webhook), keyed on Steadfast's
 * pickup id, so whichever arrives first, the other fills in the missing details.
 */
export async function upsertFromSteadfast(data, extra = {}) {
  const id = parseInt(data.id ?? data.pickup_request_id ?? 0, 10) || 0;
  if (id < 1) return null;

  const set = nonNull({
    addressId: data.user_address_id ?? data.address_id ?? null,
    policeStationId: data.police_station_id ?? null,
    pickupLocation: data.pickup_location ?? null,
    contactNumber: data.contact_number ?? null,
    note: data.note ?? null,
    estimatedQty: data.estim_qty ?? data.estimated_qty ?? null,
    serviceType: data.service_type ?? null,
    reqStatus: data.req_status !== undefined && data.req_status !== null ? parseInt(data.req_status, 10) : null,
    ...nonNull(extra),
  });

  const onInsert = { requestedAt: (data.created_at && parseDhakaDate(data.created_at)) || new Date() };
  if (set.reqStatus === undefined) onInsert.reqStatus = 0;

  return SteadfastPickupRequest.findOneAndUpdate(
    { steadfastPickupId: id },
    { $set: set, $setOnInsert: onInsert },
    { upsert: true, new: true }
  );
}

/** Handles a verified "pickup_request" webhook event. */
export async function handlePickupWebhook(event) {
  const record = await upsertFromSteadfast(event, { webhookReceivedAt: new Date(), payload: event });
  if (!record) console.warn('Steadfast pickup_request webhook without pickup_request_id', event);
}

/**
 * @returns {Promise<{already_pending: boolean}>}
 * @throws ApiError 422 when pickup settings are missing / invalid; other errors when Steadfast rejects or is unreachable
 */
export async function createPickupRequest(quantity, note, userId) {
  if (!(await isConfigured())) {
    throw new ApiError(422, 'Pickup details are missing or invalid. Fix them at Settings → Courier → Steadfast → Pickup Request on the web admin.');
  }

  const cfg = await pickupSettings();
  const payload = {
    address_id: Number(cfg.address_id),
    police_station_id: Number(cfg.police_station_id),
    address: cfg.address,
    contact_number: cfg.contact,
  };
  if (quantity !== null && quantity !== undefined) payload.estim_qty = quantity;
  const trimmed = String(note ?? '').trim();
  if (trimmed !== '') payload.note = trimmed;

  const result = await requestPickup(payload);

  // A DB problem must never hide a request that Steadfast already accepted.
  try {
    await upsertFromSteadfast(
      {
        user_address_id: payload.address_id,
        police_station_id: payload.police_station_id,
        pickup_location: payload.address,
        contact_number: payload.contact_number,
        estim_qty: payload.estim_qty ?? null,
        note: payload.note ?? null,
        ...(result.data ?? {}),
      },
      { requestedBy: userId, alreadyPending: result.already_pending }
    );
  } catch (err) {
    console.warn('Could not save Steadfast pickup request locally (API):', err.message);
  }

  console.info('Steadfast pickup requested (API)', { by: String(userId), already_pending: result.already_pending, pickup_id: result.data?.id ?? null });
  return { already_pending: result.already_pending };
}