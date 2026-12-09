import { DELIVERY_DIRECT, statusLabel } from '../../config/orderStatus.js';
import { Order } from '../../models/Order.js';
import { syncCourierStatus } from '../../services/courierSync.js';
import { ApiError } from '../../utils/ApiError.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { log, moveTo } from './orders.js';

const orderLabel = (order) => `#${order.orderNumber ?? order.numericId}`;

async function loadOrders(ids) {
  const orders = await Order.find({ numericId: { $in: ids } }).sort({ numericId: 1 });
  const skipped = ids.length > orders.length ? [`${ids.length - orders.length} order(s) not found`] : [];
  return { orders, skipped };
}

const bulkResponse = (res, done, skipped) =>
  res.json({
    message: `${done} order(s) processed${skipped.length ? `, ${skipped.length} skipped` : ''}.`,
    data: { done, skipped },
  });

/** Port of Orders::applyBulkStatus(): history + direct-delivery payout flag (+ first-confirmation capture). */
export const updateStatus = asyncHandler(async (req, res) => {
  const { ids, status } = req.body;
  const cancelReason = status === 'cancelled' ? String(req.body.cancel_reason).trim() : null;
  const { orders, skipped } = await loadOrders(ids);
  let done = 0;

  for (const order of orders) {
    if (order.status === status) {
      skipped.push(`${orderLabel(order)} (already ${statusLabel(status)})`);
      continue;
    }

    try {
      order.cancelReason = cancelReason || null;

      // Direct deliveries have no courier sync, so flag the payout here (never downgrade a paid one).
      if (
        order.deliveryMethod === DELIVERY_DIRECT &&
        ['delivered', 'returned', 'cancelled'].includes(status) &&
        order.courierPayoutStatus !== 'paid'
      ) {
        order.courierPayoutStatus = 'unpaid';
      }

      await moveTo(order, status, req.user);
      await log(
        order,
        status,
        cancelReason !== null ? `Bulk cancelled via mobile app: ${cancelReason}` : 'Bulk status update via mobile app',
        req.user
      );
      done += 1;
    } catch (err) {
      console.error('Bulk status update failed (API)', order.numericId, err);
      skipped.push(`${orderLabel(order)} (failed)`);
    }
  }

  bulkResponse(res, done, skipped);
});

const courierStatusLooksSettled = (status) => Boolean(status) && /delivered|settled|complete/i.test(status);

/**
 * Port of Orders::applyBulkMarkPaid(): non-COD orders are marked paid straight away; COD orders
 * only once the synced courier status looks delivered / settled.
 */
export const markPaid = asyncHandler(async (req, res) => {
  const { orders, skipped } = await loadOrders(req.body.ids);
  let done = 0;

  for (const order of orders) {
    if (order.paymentStatus === 'paid') {
      skipped.push(`${orderLabel(order)} (already paid)`);
      continue;
    }
    if (order.paymentMethod === 'cod' && !courierStatusLooksSettled(order.courierStatus)) {
      skipped.push(`${orderLabel(order)} (COD not yet delivered/settled)`);
      continue;
    }

    order.paymentStatus = 'paid';
    await order.save();
    done += 1;
  }

  bulkResponse(res, done, skipped);
});

/**
 * Port of Orders::applyBulkSync(): the same guarded courier sync as the single-order endpoint (booked
 * parcels only, never overrides a manual cancel/hold, forward-only). Orders are synced one after
 * another because each one calls the courier's API; the app sends at most 25 per request.
 */
export const syncCourier = asyncHandler(async (req, res) => {
  const { ids } = req.body;
  const orders = await Order.find({ numericId: { $in: ids }, courier: { $nin: [null, ''] } })
    .sort({ numericId: 1 })
    .select('numericId orderNumber');

  if (!orders.length) throw new ApiError(422, 'None of the selected orders have a courier booked.');

  const skipped = [];
  const notBooked = ids.length - orders.length;
  if (notBooked > 0) skipped.push(`${notBooked} order(s) have no courier booked`);

  let done = 0;
  for (const order of orders) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const result = await syncCourierStatus(order._id, { historyNote: 'Auto-updated from courier bulk sync' });
      if (!result) {
        skipped.push(`${orderLabel(order)} (no status returned)`);
        continue;
      }
      done += 1;
    } catch (err) {
      console.error('Bulk courier sync failed (API)', order.numericId, err);
      skipped.push(`${orderLabel(order)} (sync failed)`);
    }
  }

  bulkResponse(res, done, skipped);
});