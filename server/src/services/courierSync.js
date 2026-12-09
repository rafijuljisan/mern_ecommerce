import { resolveCourierStatus } from '../config/courierStatusMap.js';
import { courierTransitionTo, STATUS_META } from '../config/orderStatus.js';
import { CourierTrackingEvent } from '../models/CourierTrackingEvent.js';
import { Order } from '../models/Order.js';
import { OrderStatusHistory } from '../models/OrderStatusHistory.js';
import { syncStatus } from './courierService.js';
import { onOrderStatusChanged } from './orderLifecycle.js';
import { logActivity } from './activityLog.js';

export const logHistory = (orderId, status, note) =>
  OrderStatusHistory.create({ order: orderId, status, note: String(note).slice(0, 1000) });

/**
 * Applies a courier-driven change to an order. Replaces Laravel's row lock with a conditional write:
 * the update only lands if the status is still what we read, otherwise it re-reads and decides again,
 * so two concurrent webhooks can never drag an order backwards.
 *
 * @param resolved  internal status the courier event maps to (or null)
 * @param buildSet  (order, newStatus) => extra fields to $set (courier status, payout flags, ...)
 * @returns {Promise<{order: object, newStatus: string|null, currentStatus: string}|null>} null when the order is gone
 */
export async function updateOrderWithTransition(orderId, resolved, buildSet = () => ({})) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    // eslint-disable-next-line no-await-in-loop
    const order = await Order.findById(orderId).lean();
    if (!order) return null;

    const newStatus = courierTransitionTo(order, resolved); // booked only, never overrides manual cancel/hold, forward-only
    const update = { ...buildSet(order, newStatus), ...(newStatus ? { status: newStatus } : {}) };
    const done = { order, newStatus, currentStatus: newStatus ?? order.status };
    if (!Object.keys(update).length) return done;

    // eslint-disable-next-line no-await-in-loop
    const result = await Order.updateOne({ _id: order._id, status: order.status }, { $set: update });
    if (result.matchedCount === 1) {
      if (newStatus) {
        onOrderStatusChanged(order._id, newStatus);
        // updateOne skips the Mongoose hooks, so log the change here (no actor in webhooks = "System").
        logActivity({
          logName: 'order',
          event: 'updated',
          subject: { type: 'Order', id: order._id, label: order.orderNumber },
          properties: { attributes: { status: newStatus }, old: { status: order.status } },
        });
      }
      return done;
    }
  }
  throw new Error('The order changed too often while applying the courier update.');
}

/** One history row, plus the status move when allowed. Returns the new status or null. */
export async function applyTransition(orderId, resolved, note) {
  const result = await updateOrderWithTransition(orderId, resolved);
  if (!result) return null;
  await logHistory(orderId, result.currentStatus, note);
  return result.newStatus;
}

/**
 * firstOrCreate for a timeline row. The unique (order, messageHash) index makes a repeated webhook a no-op.
 * @returns {Promise<{created: boolean}>}
 */
export async function recordTrackingEvent(fields) {
  try {
    await CourierTrackingEvent.create(fields);
    return { created: true };
  } catch (err) {
    if (err?.code === 11000) return { created: false };
    throw err;
  }
}

/**
 * Marks a COD order paid because the courier's payout actually reached us. Only touches unpaid COD
 * orders, never overrides "refunded". Leaves the history line Laravel's revert logic relies on.
 */
export async function markPaidByCourierPayout(orderId, source) {
  const order = await Order.findOneAndUpdate(
    { _id: orderId, paymentMethod: 'cod', paymentStatus: 'unpaid' },
    { $set: { paymentStatus: 'paid' } },
    { new: true }
  ).lean();
  if (!order) return false;

  await logHistory(orderId, order.status, `Payment marked paid: ${source}`);
  return true;
}

/**
 * Port of CourierBookingService::sync() / Orders::applyBulkSync(): fetch the live courier status,
 * store it, flag the payout for finished parcels and move the order when allowed.
 * @returns {Promise<{courierStatus: string, changedTo: string|null}|null>} null when the courier returned no status
 */
export async function syncCourierStatus(orderId, { historyNote }) {
  const order = await Order.findById(orderId).lean();
  if (!order) return null;

  const status = await syncStatus(order);
  if (!status) return null;

  const resolved = resolveCourierStatus(status);
  const result = await updateOrderWithTransition(orderId, resolved, (current) => ({
    courierStatus: status,
    // A finished parcel now awaits a payout from the courier (never downgrade a paid one).
    ...(['delivered', 'returned', 'cancelled'].includes(resolved) && current.courierPayoutStatus !== 'paid' ? { courierPayoutStatus: 'unpaid' } : {}),
  }));

  const changedTo = result?.newStatus && STATUS_META[result.newStatus] ? result.newStatus : null;
  if (changedTo) await logHistory(orderId, changedTo, `${historyNote} (${status})`);

  return { courierStatus: status, changedTo };
}