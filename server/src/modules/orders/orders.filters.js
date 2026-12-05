import mongoose from 'mongoose';
import { escapeRegex } from '../../utils/escapeRegex.js';
import { dhakaBounds } from '../../utils/dhaka.js';
import { DELIVERY_DIRECT } from '../../config/orderStatus.js';

/** Amber "needs booking" orders: pending COD with no courier and no direct delivery. */
export const NEEDS_ATTENTION = { status: 'pending', paymentMethod: 'cod', courier: null, deliveryMethod: null };

const rangeOn = (field, from, to) => {
  if (!from && !to) return null;
  return { [field]: { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) } };
};

/**
 * Port of Order::scopeAdminFilter + scopeConfirmationFilter.
 * Date filters are inclusive Dhaka calendar days.
 */
export function buildOrderFilter(q = {}) {
  const and = [];

  if (q.search) {
    const rx = new RegExp(escapeRegex(q.search), 'i');
    and.push({ $or: ['orderNumber', 'customerName', 'customerEmail', 'customerPhone'].map((f) => ({ [f]: rx })) });
  }

  if (q.status) and.push({ status: q.status });
  if (q.flagged) and.push({ isFlagged: true });
  if (q.method) and.push({ paymentMethod: q.method });
  if (q.channel) and.push({ salesChannel: q.channel });

  if (q.courier) {
    and.push(q.courier === DELIVERY_DIRECT ? { deliveryMethod: DELIVERY_DIRECT } : { courier: q.courier });
  }

  if (q.source) and.push({ trafficSource: q.source === 'unknown' ? null : q.source });

  if (q.confirmedBy === 'none') and.push({ confirmedAt: null });
  else if (q.confirmedBy) and.push({ confirmedBy: new mongoose.Types.ObjectId(q.confirmedBy) });

  const confirmed = dhakaBounds(q.confirmedFrom, q.confirmedTo);
  const confirmedRange = rangeOn('confirmedAt', confirmed.from, confirmed.to);
  if (confirmedRange) and.push(confirmedRange);

  const created = dhakaBounds(q.dateStart, q.dateEnd);
  const createdRange = rangeOn('createdAt', created.from, created.to);
  if (createdRange) and.push(createdRange);

  const createdExact = rangeOn('createdAt', q.createdFrom, q.createdTo);
  if (createdExact) and.push(createdExact);

  switch (q.orderLimit) {
    case 'lt500':
      and.push({ total: { $lt: 500 } });
      break;
    case '500-1000':
      and.push({ total: { $gte: 500, $lte: 1000 } });
      break;
    case '1000-5000':
      and.push({ total: { $gte: 1000, $lte: 5000 } });
      break;
    case 'gt5000':
      and.push({ total: { $gt: 5000 } });
      break;
    default:
  }

  return and.length ? { $and: and } : {};
}