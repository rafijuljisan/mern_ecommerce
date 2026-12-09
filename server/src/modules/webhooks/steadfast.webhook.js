import crypto from 'node:crypto';
import { resolveCourierStatus, resolveSteadfastTracking } from '../../config/courierStatusMap.js';
import { Order } from '../../models/Order.js';
import { notifyAdmins } from '../../services/adminNotifications.js';
import { applyTransition, logHistory, recordTrackingEvent, updateOrderWithTransition } from '../../services/courierSync.js';
import { applyReturnRequest } from '../../services/returnRequests.js';
import { getSetting } from '../../services/settingsService.js';
import { handlePickupWebhook } from '../../services/steadfastPickup.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { parseDhakaDate } from '../../utils/dhaka.js';
import { round2 } from '../../utils/money.js';
import { isNumeric } from '../../utils/numeric.js';
import { safeEqual } from '../../utils/safeEqual.js';

/** Port of SteadfastWebhookController. */

/** true = only "Rider note…" messages alert admins; false = every new tracking message does. */
const NOTIFY_ONLY_RIDER_NOTES = true;

const ok = (res) => res.json({ status: 'success', message: 'Webhook received successfully.' });
const STEADFAST_LINK = /^https:\/\/([a-z0-9-]+\.)?steadfast\.com\.bd\/tl\//i;

/** If any field holds a Steadfast tracking link and the order has none stored, save it. */
async function captureTrackingUrl(order, payload) {
  if (order.trackingUrl) return;

  const find = (value) => {
    if (typeof value === 'string') return STEADFAST_LINK.test(value) ? value : null;
    if (value && typeof value === 'object') {
      for (const inner of Object.values(value)) {
        const hit = find(inner);
        if (hit) return hit;
      }
    }
    return null;
  };

  const found = find(payload);
  if (found) {
    order.trackingUrl = found.slice(0, 500);
    await Order.updateOne({ _id: order._id }, { $set: { trackingUrl: order.trackingUrl } });
  }
}

async function applyDeliveryStatus(order, payload) {
  const courierStatus = String(payload.status ?? 'unknown').toLowerCase();
  const delivered = ['delivered', 'partial_delivered'].includes(courierStatus);

  // Delivered != paid: for COD the courier still holds the cash until a payout is settled to us, so
  // payment_status is NOT touched here (the payout import, or an admin, marks it paid).
  const result = await updateOrderWithTransition(order._id, resolveCourierStatus(courierStatus), (current) => ({
    courierStatus,
    // Finished parcels now await a payout from Steadfast.
    ...(['delivered', 'partial_delivered', 'cancelled'].includes(courierStatus) && current.courierPayoutStatus !== 'paid' ? { courierPayoutStatus: 'unpaid' } : {}),
    // Partial delivery: cod_amount is the amount actually collected (e.g. 599 -> 121).
    ...(delivered && payload.cod_amount !== undefined && payload.cod_amount !== null && isNumeric(payload.cod_amount)
      ? { courierCollectedAmount: round2(payload.cod_amount) }
      : {}),
  }));
  if (!result) return;

  await logHistory(order._id, result.currentStatus, `Steadfast webhook: ${courierStatus}${payload.tracking_message ? ` — ${payload.tracking_message}` : ''}`);
}

async function applyReturnRequestEvent(order, payload) {
  const request = {
    id: payload.return_request_id ?? null,
    status: payload.status ?? null,
    reason: payload.reason ?? null,
    consignment_id: payload.consignment_id ?? null,
  };
  if (request.id === null || request.status === null) {
    console.warn('Steadfast webhook: return_request missing id/status', payload);
    return;
  }
  await applyReturnRequest(order.toObject(), request, { notify: true });
}

async function applyTrackingUpdate(order, payload) {
  const message = String(payload.tracking_message ?? '').trim();
  if (message === '') return;

  const eventAt = payload.updated_at ? parseDhakaDate(payload.updated_at) : null;

  // Same message at the same timestamp = webhook retry.
  const messageHash = crypto.createHash('sha1').update(`${message.toLowerCase()}|${eventAt ? eventAt.toISOString() : ''}`).digest('hex');
  const derivedStatus = resolveSteadfastTracking(message);

  const { created } = await recordTrackingEvent({
    order: order._id,
    courier: 'steadfast',
    message,
    messageHash,
    eventAt: eventAt ?? new Date(),
    derivedStatus,
  });
  if (!created) return;

  // Only for a newly stored event, so Steadfast retries never notify twice. Never fails the webhook.
  const isRiderNote = message.toLowerCase().startsWith('rider note');
  if (!NOTIFY_ONLY_RIDER_NOTES || isRiderNote) {
    try {
      await notifyAdmins('courier_note', { order, data: { message, isRiderNote } });
    } catch (err) {
      console.warn('Steadfast webhook: courier note notification skipped —', err.message);
    }
  }

  await applyTransition(order._id, derivedStatus, `Steadfast tracking: ${message}`);
}

export const steadfastWebhook = asyncHandler(async (req, res) => {
  const expected = String((await getSetting('steadfast_webhook_token')) ?? '');
  const header = String(req.headers.authorization ?? '');
  const received = header.startsWith('Bearer ') ? header.slice(7) : header;

  if (!expected || !safeEqual(received, expected)) {
    console.warn('Steadfast webhook: token mismatch — request rejected.', req.body?.notification_type);
    return res.status(401).json({ status: 'error', message: 'Invalid or missing authentication token.' });
  }

  const payload = req.body && typeof req.body === 'object' ? req.body : {};
  const type = payload.notification_type ?? null;

  // Pickup events describe a pickup, not a parcel: no consignment_id, so they are handled first.
  if (type === 'pickup_request') {
    try {
      await handlePickupWebhook(payload);
    } catch (err) {
      console.warn('Steadfast webhook: pickup_request not saved —', err.message);
    }
    return ok(res);
  }

  if (!payload.consignment_id) return res.status(422).json({ status: 'error', message: 'Invalid consignment ID.' });

  const order = await Order.findOne({ consignmentId: String(payload.consignment_id), courier: 'steadfast' });
  if (!order) {
    console.info(`Steadfast webhook: no matching order for consignment ${payload.consignment_id}`);
    return ok(res);
  }

  await captureTrackingUrl(order, payload);

  if (type === 'delivery_status') await applyDeliveryStatus(order, payload);
  else if (type === 'tracking_update') await applyTrackingUpdate(order, payload);
  else if (type === 'return_request') await applyReturnRequestEvent(order, payload);
  else console.info('Steadfast webhook: unknown notification_type', type);

  return ok(res);
});