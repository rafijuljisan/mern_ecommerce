import { DELIVERY_DIRECT } from '../../config/orderStatus.js';
import { Order } from '../../models/Order.js';
import { bookShipment } from '../../services/courierBooking.js';
import { syncCourierStatus } from '../../services/courierSync.js';
import { ApiError } from '../../utils/ApiError.js';
import { statusLabel } from '../../config/orderStatus.js';
import { applyStatus } from './orders.actions.service.js';

const label = (order) => `#${order.orderNumber ?? order.numericId}`;

/** Loads the orders in the order requested. Missing ones are reported, never fatal. */
async function loadOrders(ids) {
  const found = await Order.find({ _id: { $in: ids } });
  const byId = new Map(found.map((order) => [String(order._id), order]));
  const orders = ids.map((id) => byId.get(String(id))).filter(Boolean);
  const skipped = orders.length < ids.length ? [`${ids.length - orders.length} order(s) not found`] : [];
  return { orders, skipped };
}

/** Status change for many orders, one by one so a single failure never blocks the rest. */
export async function bulkStatus({ ids, status, reason }, user) {
  const { orders, skipped } = await loadOrders(ids);
  let done = 0;

  for (const order of orders) {
    if (order.status === 'lost') {
      skipped.push(`${label(order)} (written off as lost)`);
      continue;
    }
    if (order.status === status) {
      skipped.push(`${label(order)} (already ${statusLabel(status)})`);
      continue;
    }

    try {
      const from = order.status;

      order.cancelReason = status === 'cancelled' ? reason : null;

      if (status === 'on_hold') {
        order.previousStatus = from;
        order.holdReason = reason ?? null;
      } else if (from === 'on_hold') {
        order.previousStatus = null;
        order.holdReason = null;
      }

      // Direct deliveries have no courier sync, so flag the payout here (never downgrade a paid one).
      if (
        order.deliveryMethod === DELIVERY_DIRECT &&
        ['delivered', 'returned', 'cancelled'].includes(status) &&
        order.courierPayoutStatus !== 'paid'
      ) {
        order.courierPayoutStatus = 'unpaid';
      }

      // eslint-disable-next-line no-await-in-loop
      await applyStatus(order, status, status === 'cancelled' ? `Bulk cancelled by admin: ${reason}` : 'Bulk status update by admin', user);
      done += 1;
    } catch (err) {
      console.error('Bulk status update failed', String(order._id), err);
      skipped.push(`${label(order)} (failed)`);
    }
  }

  return { done, skipped };
}

const looksSettled = (status) => Boolean(status) && /delivered|settled|complete/i.test(status);

/** Non-COD orders are marked paid at once; COD only after the courier status looks delivered / settled. */
export async function bulkMarkPaid({ ids }) {
  const { orders, skipped } = await loadOrders(ids);
  let done = 0;

  for (const order of orders) {
    if (order.paymentStatus === 'paid') {
      skipped.push(`${label(order)} (already paid)`);
      continue;
    }
    if (order.paymentMethod === 'cod' && !looksSettled(order.courierStatus)) {
      skipped.push(`${label(order)} (COD not yet delivered/settled)`);
      continue;
    }

    try {
      order.paymentStatus = 'paid';
      // eslint-disable-next-line no-await-in-loop
      await order.save();
      done += 1;
    } catch (err) {
      console.error('Bulk mark paid failed', String(order._id), err);
      skipped.push(`${label(order)} (failed)`);
    }
  }

  return { done, skipped };
}

/** Same guarded courier sync as the single-order button. Sequential: each call hits the courier's API. */
export async function bulkSyncCourier({ ids }) {
  const orders = await Order.find({ _id: { $in: ids }, courier: { $nin: [null, ''] } }).select('orderNumber numericId');
  if (!orders.length) throw new ApiError(422, 'None of the selected orders have a courier booked.');

  const skipped = [];
  if (ids.length > orders.length) skipped.push(`${ids.length - orders.length} order(s) have no courier booked`);

  let done = 0;
  for (const order of orders) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const result = await syncCourierStatus(order._id, { historyNote: 'Auto-updated from courier bulk sync' });
      if (!result) {
        skipped.push(`${label(order)} (no status returned)`);
        continue;
      }
      done += 1;
    } catch (err) {
      console.error('Bulk courier sync failed', String(order._id), err);
      skipped.push(`${label(order)} (sync failed)`);
    }
  }

  return { done, skipped };
}

/** Books every selected order with Steadfast using the SAME district / thana. Orders already booked are skipped. */
export async function bulkDispatch({ ids, districtName, thanaName }, user) {
  const { orders, skipped } = await loadOrders(ids);
  let done = 0;

  for (const order of orders) {
    try {
      // eslint-disable-next-line no-await-in-loop
      await bookShipment(
        order._id,
        { courier: 'steadfast', district_name: districtName, thana_name: thanaName, delivery_type: 1 },
        user
      );
      done += 1;
    } catch (err) {
      const reason = err instanceof ApiError ? err.message : `failed: ${err.message}`;
      skipped.push(`${label(order)} (${reason})`);
    }
  }

  return { done, skipped };
}