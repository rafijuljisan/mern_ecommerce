import { REPORTABLE_ORDER_STATUSES } from '../../config/incidentTypes.js';
import { isDirectDelivery, statusLabel } from '../../config/orderStatus.js';
import { StockIncident } from '../../models/StockIncident.js';
import { ApiError } from '../../utils/ApiError.js';

export const lineName = (item) => (item.variantName ? `${item.productName} (${item.variantName})` : item.productName);

/** Only a parcel that has left the warehouse can be lost or damaged on the way. */
export function assertReportable(order) {
  if (!order.courier && !isDirectDelivery(order)) {
    throw new ApiError(
      422,
      `Order ${order.orderNumber} has no courier or direct delivery set, so its goods have not left the warehouse yet. For goods lost on your side use "Lost by us".`
    );
  }

  if (!REPORTABLE_ORDER_STATUSES.includes(order.status)) {
    throw new ApiError(
      422,
      `Order ${order.orderNumber} is ${statusLabel(order.status)}. Only parcels that have left the warehouse can be reported.`
    );
  }
}

/**
 * Every line of the order with how many of its units are not yet written off by a posted incident.
 * Pass the session inside a transaction, so lines written earlier in it are counted.
 */
export async function pendingLines(order, session = null) {
  const reported = await StockIncident.aggregate([
    { $match: { order: order._id, status: 'posted' } },
    { $group: { _id: '$orderItemId', quantity: { $sum: '$quantity' } } },
  ]).session(session);

  const byItem = new Map(reported.map((row) => [String(row._id), row.quantity]));

  return order.items.map((item) => {
    const done = byItem.get(String(item._id)) ?? 0;
    return {
      itemId: String(item._id),
      item,
      name: lineName(item),
      ordered: item.quantity,
      reported: done,
      pending: Math.max(0, item.quantity - done),
    };
  });
}