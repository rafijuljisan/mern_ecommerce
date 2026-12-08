import { STATUS_META } from '../../config/orderStatus.js';
import { getStats } from '../../services/orderStats.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { dhakaBounds } from '../../utils/dhaka.js';

/** Order::STATUS_META exactly as the app expects it (snake_case keys). */
const statuses = Object.fromEntries(
  Object.entries(STATUS_META).map(([key, meta]) => [key, { label: meta.label, color: meta.color, courier_auto: meta.courierAuto }])
);

export const index = asyncHandler(async (req, res) => {
  const { from, to } = dhakaBounds(req.query.date_start, req.query.date_end);
  res.json({ stats: await getStats(from, to), statuses });
});