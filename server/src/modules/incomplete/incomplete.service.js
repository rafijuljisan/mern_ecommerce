import { IncompleteOrder } from '../../models/IncompleteOrder.js';
import { ApiError } from '../../utils/ApiError.js';
import { escapeRegex } from '../../utils/escapeRegex.js';
import { buildMeta } from '../../utils/pagination.js';
import { csvRow } from '../../utils/csv.js';
import { CALL_STATUSES } from '../../config/incompleteOrder.js';
import { sourceLabel } from '../../services/trafficSource.js';

const callInfo = (key) => ({ key: key ?? 'not_called', ...(CALL_STATUSES[key] ?? CALL_STATUSES.not_called) });

export function presentIncomplete(io) {
  return {
    id: String(io._id),
    phone: io.phone,
    name: io.name,
    email: io.email ?? null,
    address: io.shippingAddress ?? null,
    city: io.city ?? null,
    postalCode: io.postalCode ?? null,
    zone: io.shippingZone?.name ? { id: String(io.shippingZone._id), name: io.shippingZone.name } : null,
    zoneId: io.shippingZone ? String(io.shippingZone._id ?? io.shippingZone) : null,
    items: io.cartSnapshot ?? [],
    subtotal: io.subtotal ?? null,
    shippingCost: io.shippingCost ?? null,
    total: io.total ?? null,
    // The coupon discount is not stored, only implied by the totals (same as the Laravel admin).
    discount:
      io.subtotal != null && io.total != null
        ? Math.max(0, Math.round((io.subtotal + (io.shippingCost ?? 0) - io.total) * 100) / 100)
        : 0,
    source: io.source,
    landingSlug: io.landingSlug ?? null,
    status: io.status,
    attempts: io.attempts,
    failedReason: io.failedReason ?? null,
    callStatus: callInfo(io.callStatus),
    callStatusUpdatedAt: io.callStatusUpdatedAt ?? null,
    callStatusUpdatedBy: io.callStatusUpdatedBy?.name ?? null,
    trafficSource: io.trafficSource ?? null,
    trafficSourceLabel: sourceLabel(io.trafficSource),
    lastActivityAt: io.lastActivityAt,
    createdAt: io.createdAt,
  };
}

function buildFilter({ search, callStatus } = {}) {
  const filter = { status: { $ne: 'recovered' } };
  // Leads migrated from Laravel may have no callStatus at all: they count as "not contacted".
  if (callStatus) filter.callStatus = callStatus === 'not_called' ? { $in: ['not_called', null] } : callStatus;
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: rx }, { phone: rx }];
  }
  return filter;
}

export async function list(q) {
  const filter = buildFilter(q);
  const [rows, total] = await Promise.all([
    IncompleteOrder.find(filter)
      .sort({ lastActivityAt: -1, _id: -1 })
      .skip((q.page - 1) * q.limit)
      .limit(q.limit)
      .populate('shippingZone', 'name')
      .populate('callStatusUpdatedBy', 'name')
      .lean(),
    IncompleteOrder.countDocuments(filter),
  ]);
  return { items: rows.map(presentIncomplete), meta: buildMeta(q.page, q.limit, total) };
}

export async function get(id) {
  const io = await IncompleteOrder.findOne({ _id: id, status: { $ne: 'recovered' } })
    .populate('shippingZone', 'name')
    .populate('callStatusUpdatedBy', 'name')
    .lean();
  if (!io) throw ApiError.notFound('Incomplete order not found');
  return presentIncomplete(io);
}

export async function updateCallStatus(id, status, user) {
  const io = await IncompleteOrder.findOne({ _id: id, status: { $ne: 'recovered' } });
  if (!io) throw ApiError.notFound('Incomplete order not found');

  if ((io.callStatus ?? 'not_called') !== status) {
    io.callStatus = status;
    io.callStatusUpdatedAt = new Date();
    io.callStatusUpdatedBy = user._id;
    // Only real contact attempts (calls, message sends) bump the counter.
    if (CALL_STATUSES[status].attempt) io.attempts = (io.attempts ?? 0) + 1;
    await io.save();
  }
  return get(id);
}

export async function abandon(id) {
  const io = await IncompleteOrder.findOneAndUpdate({ _id: id, status: { $ne: 'recovered' } }, { $set: { status: 'abandoned' } });
  if (!io) throw ApiError.notFound('Incomplete order not found');
}

export async function remove(id) {
  const result = await IncompleteOrder.deleteOne({ _id: id });
  if (!result.deletedCount) throw ApiError.notFound('Incomplete order not found');
}

/** Streams the current (filtered) list as CSV. */
export async function streamCsv(q, res) {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="incomplete-orders-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.write('\uFEFF'); // UTF-8 BOM so Excel shows Bangla text correctly
  res.write(
    csvRow(['Name', 'Phone', 'Email', 'Address', 'City', 'Postal Code', 'Source', 'Attempts', 'Contact Status', 'Amount', 'Failed Reason', 'Last Activity'])
  );

  for await (const io of IncompleteOrder.find(buildFilter(q)).sort({ lastActivityAt: -1 }).lean().cursor()) {
    res.write(
      csvRow([
        io.name, io.phone, io.email, io.shippingAddress, io.city, io.postalCode,
        String(io.source ?? '').replace(/_/g, ' '),
        io.attempts,
        callInfo(io.callStatus).label,
        io.total != null ? Number(io.total).toFixed(2) : '',
        io.failedReason,
        io.lastActivityAt ? new Date(io.lastActivityAt).toISOString().replace('T', ' ').slice(0, 19) : '',
      ])
    );
  }
  res.end();
}
