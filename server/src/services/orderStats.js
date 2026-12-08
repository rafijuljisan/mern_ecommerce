import { IncompleteOrder } from '../models/IncompleteOrder.js';
import { Order } from '../models/Order.js';
import { STATUS_FLOW } from '../config/orderStatus.js';
import { round2 } from '../utils/money.js';

const DAY_MS = 86_400_000;

/** PHP round(): halves go away from zero (Math.round(-2.5) would give -2). */
const phpRound = (n) => Math.sign(n) * Math.round(Math.abs(n));

const rangeFilter = (from, to) =>
  from || to ? { createdAt: { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) } } : {};

async function sumTotal(filter) {
  const [row] = await Order.aggregate([{ $match: filter }, { $group: { _id: null, sum: { $sum: '$total' } } }]);
  return Number(row?.sum ?? 0);
}

const gmvBetween = (from, to) => sumTotal({ status: { $ne: 'cancelled' }, createdAt: { $gte: from, $lte: to } });

async function gmvTrendPercent(from, to) {
  let current;
  let previous;

  if (from && to) {
    // Compare against the equal-length period immediately before the range.
    const length = to.getTime() - from.getTime() + 1;
    [current, previous] = await Promise.all([
      gmvBetween(from, to),
      gmvBetween(new Date(from.getTime() - length), new Date(from.getTime() - 1)),
    ]);
  } else {
    // Legacy behaviour: last 30 days vs the 30 days before.
    const now = Date.now();
    [current, previous] = await Promise.all([
      sumTotal({ status: { $ne: 'cancelled' }, createdAt: { $gte: new Date(now - 30 * DAY_MS) } }),
      gmvBetween(new Date(now - 60 * DAY_MS), new Date(now - 30 * DAY_MS)),
    ]);
  }

  if (previous <= 0) return current > 0 ? 100 : 0;
  return phpRound(((current - previous) / previous) * 100);
}

/** Port of OrderStatsService::getStats(). Dates are exact instants (see dhakaBounds). */
export async function getStats(from = null, to = null) {
  const scope = rangeFilter(from, to);

  const [byStatus, total, flagged, incomplete, gmv, processingBooked, trend] = await Promise.all([
    Order.aggregate([{ $match: scope }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
    Order.countDocuments(scope),
    Order.countDocuments({ ...scope, isFlagged: true }),
    // Running to-do total: intentionally not filtered by the date range.
    IncompleteOrder.countDocuments({ status: { $ne: 'recovered' } }),
    sumTotal({ ...scope, status: { $ne: 'cancelled' } }),
    Order.countDocuments({ ...scope, status: 'processing', courier: { $ne: null } }),
    gmvTrendPercent(from, to),
  ]);

  const counts = Object.fromEntries(byStatus.map((row) => [row._id, row.n]));
  const processing = counts.processing ?? 0;
  const delivered = counts.delivered ?? 0;
  const deliveredBase = delivered + (counts.cancelled ?? 0) + (counts.returned ?? 0);

  const stats = {
    total,
    flagged,
    incomplete,
    gmv: round2(gmv),
    gmv_trend_pct: trend,
    processing_pct: processing > 0 ? phpRound((processingBooked / processing) * 100) : 0,
    delivered_success_pct: deliveredBase > 0 ? phpRound((delivered / deliveredBase) * 100) : 0,
  };

  for (const status of STATUS_FLOW) stats[status] = counts[status] ?? 0;
  return stats;
}