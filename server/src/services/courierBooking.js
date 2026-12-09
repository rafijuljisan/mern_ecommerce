import { CARRYBEE_MAX_GRAMS, CARRYBEE_MIN_GRAMS } from '../config/courier.js';
import { isDirectDelivery } from '../config/orderStatus.js';
import { CourierBookingLock } from '../models/CourierBookingLock.js';
import { CourierTrackingEvent } from '../models/CourierTrackingEvent.js';
import { Order } from '../models/Order.js';
import { OrderNote } from '../models/OrderNote.js';
import { OrderStatusHistory } from '../models/OrderStatusHistory.js';
import { fieldError } from '../modules/v1/errors.js';
import { captureConfirmation, confirmationNoteBody } from '../modules/orders/orders.confirm.js';
import { ApiError } from '../utils/ApiError.js';
import { normalizeBdPhone } from '../utils/bdPhone.js';
import { ucfirst } from '../utils/text.js';
import * as carrybee from './carrybeeApi.js';
import { bookWithCourier } from './courierService.js';
import { syncCourierStatus } from './courierSync.js';
import { parcelWeightGrams, productWeights } from './parcelWeight.js';
import { lastKnownPoliceStations, policeStations } from './steadfastCourier.js';

/** Port of CourierBookingService.php: the booking screen payload, location lookups, booking and sync. */

const DIRECT_MESSAGE = 'This order is set to Direct Delivery. Undo it first to book a courier.';
const alreadyBooked = (order) => new ApiError(409, `This order is already booked with ${ucfirst(String(order.courier))}.`);

/* ------------------------------ location lookups ------------------------------ */

/**
 * Steadfast's live district/thana list (cached for a day). When Steadfast is unreachable the last list
 * fetched since this server started is used; Laravel's local BdDistrict / BdUpazila tables are not ported.
 */
async function steadfastLocations() {
  try {
    return { grouped: await policeStations(), usingFallback: false };
  } catch (err) {
    console.warn('Steadfast police_stations unavailable, using the last saved list:', err.message);
    return { grouped: lastKnownPoliceStations() ?? {}, usingFallback: true };
  }
}

const carrybeeLookup = (label, loader) => async (...args) => {
  try {
    return await loader(...args);
  } catch (err) {
    console.warn(`Could not load Carrybee ${label}:`, err.message);
    throw new ApiError(502, `Could not load Carrybee ${label}: ${err.message}`);
  }
};

export const carrybeeCities = carrybeeLookup('cities', carrybee.cities);
export const carrybeeZones = carrybeeLookup('zones', carrybee.zones);
export const carrybeeAreas = carrybeeLookup('areas', carrybee.areas);

async function safeCarrybeeStores() {
  try {
    return await carrybee.stores();
  } catch (err) {
    console.warn('Could not read Carrybee stores:', err.message);
    return [];
  }
}

/* ------------------------------ booking screen ------------------------------ */

/** Everything the app needs to render the booking screen in one call (a lean order). */
export async function bookingOptions(order) {
  const isCod = order.paymentMethod === 'cod';
  const weights = await productWeights([order]);
  const latest = order.courier
    ? await CourierTrackingEvent.findOne({ order: order._id }).sort({ eventAt: -1, _id: -1 }).select('message').lean()
    : null;

  const data = {
    booked: Boolean(order.courier),
    courier: order.courier
      ? {
          name: order.courier,
          consignment_id: order.consignmentId ?? null,
          tracking_number: order.trackingNumber ?? null,
          tracking_url: order.trackingUrl ?? null,
          status: order.courierStatus ?? null,
          latest_tracking: latest?.message ?? null,
        }
      : null,
    couriers: [
      { key: 'steadfast', label: 'Steadfast' },
      { key: 'carrybee', label: 'Carrybee' },
    ],
    destination: {
      name: order.customerName,
      phone: order.customerPhone ?? null,
      address: [order.shippingAddress, order.city, order.postalCode].filter(Boolean).join(', '),
      payment: isCod ? 'cod' : 'prepaid',
      cod_amount: isCod ? Number(order.total) : 0,
    },
    suggested_weight_grams: parcelWeightGrams(order, weights),
    weight_missing: (order.items ?? []).some((i) => !weights.get(String(i.product))),
    limits: { weight_min_grams: CARRYBEE_MIN_GRAMS, weight_max_grams: CARRYBEE_MAX_GRAMS },
    steadfast: null,
    carrybee: null,
    warnings: [],
  };

  // Already booked: only the summary, no external courier API calls.
  if (order.courier) return data;

  const locations = await steadfastLocations();
  data.steadfast = {
    using_fallback: locations.usingFallback,
    districts: Object.entries(locations.grouped).map(([name, thanas]) => ({ name, thanas })),
  };
  if (locations.usingFallback) {
    data.warnings.push(
      Object.keys(locations.grouped).length
        ? "Couldn't reach Steadfast's live district/thana list. Showing the last saved list, which may be slightly out of date."
        : "Couldn't reach Steadfast's district/thana list. Try again in a moment."
    );
  }

  const stores = await safeCarrybeeStores();
  if (!stores.length) data.warnings.push('No Carrybee store configured. Add one in Settings → Courier.');

  let cities = [];
  try {
    cities = (await carrybee.isConfigured()) ? await carrybeeCities() : [];
    if (!cities.length) throw new Error('no cities');
  } catch {
    data.warnings.push("Couldn't load Carrybee cities. Check your Carrybee credentials in Settings → Courier.");
  }

  data.carrybee = {
    stores,
    default_store_id: stores[0]?.store_id ?? null,
    cities,
    delivery_types: [
      { id: 1, label: 'Normal' },
      { id: 2, label: 'Express' },
    ],
  };
  return data;
}

/* ---------------------------------- booking ---------------------------------- */

async function buildSteadfastOptions(input) {
  const district = String(input.district_name ?? '').trim();
  const thana = String(input.thana_name ?? '').trim();

  // Re-validate against the current list; never trust client state.
  const { grouped } = await steadfastLocations();
  if (!(grouped[district] ?? []).includes(thana)) {
    throw fieldError('thana_name', 'That thana is not valid for the selected district. Please reselect.');
  }
  return { district_name: district, upazila_name: thana };
}

/** @returns {Promise<[object, string]>} [courier options, store name] */
async function buildCarrybeeOptions(order, input) {
  const cityId = Number(input.city_id);
  const zoneId = Number(input.zone_id);
  const areaId = input.area_id ? Number(input.area_id) : null;

  // The store must still exist in Settings; nothing chosen means the default store.
  const stores = await safeCarrybeeStores();
  if (!stores.length) throw fieldError('store_id', 'No Carrybee pickup store is configured. Add one in Settings → Courier.');

  const store = input.store_id ? stores.find((s) => s.store_id === String(input.store_id)) : stores[0];
  if (!store) throw fieldError('store_id', 'Select a valid Carrybee pickup store.');

  // Weight: explicit value, else the auto-calculated parcel weight.
  const weight = Math.trunc(Number(input.weight_grams ?? parcelWeightGrams(order, await productWeights([order]))));
  if (weight < CARRYBEE_MIN_GRAMS || weight > CARRYBEE_MAX_GRAMS) {
    throw fieldError('weight_grams', `Parcel weight must be between ${CARRYBEE_MIN_GRAMS} and ${CARRYBEE_MAX_GRAMS.toLocaleString('en-US')} grams.`);
  }

  // Location hierarchy: the zone must belong to the city, the area to the zone.
  if (!(await carrybeeZones(cityId)).some((z) => Number(z.id) === zoneId)) {
    throw fieldError('zone_id', 'The selected zone does not belong to the selected city.');
  }
  if (areaId !== null && !(await carrybeeAreas(cityId, zoneId)).some((a) => Number(a.id) === areaId)) {
    throw fieldError('area_id', 'The selected area does not belong to the selected zone.');
  }

  return [
    { city_id: cityId, zone_id: zoneId, area_id: areaId, delivery_type: Number(input.delivery_type ?? 1), store_id: store.store_id, weight_grams: weight },
    store.name,
  ];
}

/**
 * Books a shipment: double-booking guard, phone check, Steadfast thana / Carrybee store + weight
 * validation, status -> processing (the first confirmation is recorded like in Laravel), history line.
 * @returns {Promise<{courier: string, trackingNumber: string}>}
 */
export async function bookShipment(orderId, input, user) {
  const courierKey = input.courier;
  const order = await Order.findById(orderId).lean();
  if (!order) throw ApiError.notFound('Order not found');

  // Fast, friendly pre-check (the authoritative check is under the lock below).
  if (order.courier) throw alreadyBooked(order);
  if (isDirectDelivery(order)) throw new ApiError(422, DIRECT_MESSAGE);

  // Phone guard: auto-correct fixable numbers, block unfixable ones.
  const cleanPhone = normalizeBdPhone(order.customerPhone);
  if (cleanPhone === null) {
    throw new ApiError(422, `The customer phone "${order.customerPhone || 'empty'}" is invalid. Use an 11-digit mobile number like 01712345678, then book again.`);
  }
  if (cleanPhone !== order.customerPhone) await Order.updateOne({ _id: order._id }, { $set: { customerPhone: cleanPhone } });

  let options = {};
  let storeName = null;
  if (courierKey === 'carrybee') [options, storeName] = await buildCarrybeeOptions(order, input);
  if (courierKey === 'steadfast') options = await buildSteadfastOptions(input);

  // A double tap / second device must not book twice.
  try {
    await CourierBookingLock.create({ _id: order._id });
  } catch (err) {
    if (err?.code === 11000) throw new ApiError(409, 'A booking for this order is already in progress.');
    throw err;
  }

  try {
    const locked = await Order.findById(orderId);
    if (locked.courier) throw alreadyBooked(locked);
    if (isDirectDelivery(locked)) throw new ApiError(422, DIRECT_MESSAGE);

    const result = await bookWithCourier(locked, courierKey, options);

    const from = locked.status;
    Object.assign(locked, {
      courier: result.courier,
      consignmentId: result.consignment_id,
      trackingNumber: result.tracking_number,
      trackingUrl: result.tracking_url ?? null,
      courierStatus: result.courier_status ?? null,
      courierDeliveryFee: result.delivery_fee ?? null,
      courierCodFee: result.cod_fee ?? null,
      status: 'processing',
    });
    const confirmed = captureConfirmation(locked, from, user); // pending -> processing counts as the first confirmation

    try {
      await locked.save();
    } catch (err) {
      console.error(`Booked ${result.courier} consignment ${result.consignment_id} for order ${order.numericId}, but saving it failed:`, err);
      throw new ApiError(422, `Booked with ${ucfirst(result.courier)} (consignment ${result.consignment_id}) but the order could not be saved. Do not book again; tell the developer.`);
    }

    if (confirmed) await OrderNote.create({ order: locked._id, user: user._id, body: confirmationNoteBody(user, from) });
    await OrderStatusHistory.create({
      order: locked._id,
      status: 'processing',
      note: `${ucfirst(result.courier)} shipment booked via mobile app. Consignment: ${result.consignment_id}${storeName ? ` (Store: ${storeName})` : ''}`,
      user: user._id,
    });

    return { courier: result.courier, trackingNumber: result.tracking_number };
  } catch (err) {
    if (err instanceof ApiError) throw err;
    console.error('Courier booking failed (API)', order.numericId, err);
    throw new ApiError(422, `Booking failed: ${err.message}`);
  } finally {
    await CourierBookingLock.deleteOne({ _id: order._id }).catch(() => {});
  }
}

/** @returns {Promise<{courierStatus: string, changedTo: string|null}>} */
export async function syncOrder(orderId) {
  const order = await Order.findById(orderId).select('courier').lean();
  if (!order) throw ApiError.notFound('Order not found');
  if (!order.courier) throw new ApiError(422, 'This order has not been booked with a courier yet.');

  const result = await syncCourierStatus(orderId, { historyNote: 'Auto-updated from courier sync' });
  if (!result) throw new ApiError(502, 'Could not fetch courier status.');
  return result;
}