import mongoose from 'mongoose';
import { Order } from '../../models/Order.js';
import { OrderNote } from '../../models/OrderNote.js';
import { CourierTrackingEvent } from '../../models/CourierTrackingEvent.js';
import { OrderStatusHistory } from '../../models/OrderStatusHistory.js';
import { User } from '../../models/User.js';
import { ApiError } from '../../utils/ApiError.js';
import { dhakaBounds } from '../../utils/dhaka.js';
import { buildMeta } from '../../utils/pagination.js';
import { STATUS_FLOW, statusLabel } from '../../config/orderStatus.js';
import { captureConfirmation, confirmationNoteBody } from './orders.confirm.js';
import { buildOrderFilter, NEEDS_ATTENTION } from './orders.filters.js';
import { notifyNoteAdded } from '../../services/orderNoteNotifications.js';
import { presentNote, presentOrderDetail, presentOrderRow } from './orders.presenter.js';

export const HEAVY_LIST_FIELDS = '-fraudData -steadfastCheckData -lastTouch -userAgent';

export async function list(q) {
  const filter = buildOrderFilter(q);

  const [rows, total] = await Promise.all([
    Order.find(filter)
      .sort({ [q.sort]: q.order === 'asc' ? 1 : -1, _id: -1 })
      .skip((q.page - 1) * q.limit)
      .limit(q.limit)
      .select(HEAVY_LIST_FIELDS)
      .populate('confirmedBy', 'name')
      .lean(),
    Order.countDocuments(filter),
  ]);

  return { items: rows.map(presentOrderRow), meta: buildMeta(q.page, q.limit, total) };
}

/** Counts for the status tabs of the orders page. */
export async function stats() {
  const [byStatus, flagged, needsAttention, total] = await Promise.all([
    Order.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
    Order.countDocuments({ isFlagged: true }),
    Order.countDocuments(NEEDS_ATTENTION),
    Order.estimatedDocumentCount(),
  ]);

  const counts = Object.fromEntries(STATUS_FLOW.map((s) => [s, 0]));
  for (const row of byStatus) counts[row._id] = row.n;

  return { total, flagged, needsAttention, byStatus: counts };
}

export async function getDetail(id) {
  const order = await Order.findById(id)
    .populate('confirmedBy', 'name')
    .populate('shippingZone', 'name')
    .populate('purchaseConfirmedBy', 'name')
    .lean();
  if (!order) throw ApiError.notFound('Order not found');

  const [notes, history, trackingEvents] = await Promise.all([
    OrderNote.find({ order: id }).sort({ createdAt: -1, _id: -1 }).populate('user', 'name').lean(),
    OrderStatusHistory.find({ order: id }).sort({ createdAt: 1, _id: 1 }).populate('user', 'name').lean(),
    CourierTrackingEvent.find({ order: id }).sort({ eventAt: -1, _id: -1 }).lean(),
  ]);

  return presentOrderDetail(order, { notes, history, trackingEvents });
}

/**
 * Manual status change by a staff member (the Laravel admin UI / mobile app).
 *  - cancelled needs a reason; scheduled needs a ship date
 *  - on_hold remembers the previous status so it can be released
 *  - the FIRST move into Processing from pending/on_hold/scheduled records who confirmed
 *    the order (never overwritten) and leaves an internal note
 * Runs in one transaction so the order, its history and the note stay consistent.
 */
export async function changeStatus(id, input, user) {
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const order = await Order.findById(id).session(session);
      if (!order) throw ApiError.notFound('Order not found');

      const from = order.status;
      const to = input.status;
      if (from === to) throw ApiError.conflict(`This order is already ${statusLabel(from)}`);

      order.status = to;

      if (to === 'cancelled') order.cancelReason = input.reason;
      else if (from === 'cancelled') order.cancelReason = null;

      if (to === 'on_hold') {
        order.previousStatus = from;
        order.holdReason = input.reason ?? null;
      } else if (from === 'on_hold') {
        order.previousStatus = null;
        order.holdReason = null;
      }

      if (to === 'scheduled') order.shipAfter = input.shipAfter;
      else if (from === 'scheduled') order.shipAfter = null;

      const firstConfirmation = captureConfirmation(order, from, user);

      await order.save({ session });

      const note =
        input.note ??
        (input.reason
          ? `${statusLabel(to)}: ${input.reason}`
          : `Status changed from ${statusLabel(from)} to ${statusLabel(to)} by ${user.name}`);

      await OrderStatusHistory.create([{ order: order._id, status: to, note: note.slice(0, 255), user: user._id }], { session });

      if (firstConfirmation) {
        await OrderNote.create(
          [{ order: order._id, user: user._id, body: confirmationNoteBody(user, from) }],
          { session }
        );
      }
    });
  } finally {
    await session.endSession();
  }

  return getDetail(id);
}

export async function addNote(id, body, user) {
  if (!(await Order.exists({ _id: id }))) throw ApiError.notFound('Order not found');

  const note = await OrderNote.create({ order: id, user: user._id, body });
  notifyNoteAdded(note).catch((err) => console.warn('Order note notification skipped:', err.message));
  return presentNote({ ...note.toObject(), user: { _id: user._id, name: user.name } });
}

/** Orders confirmed per staff member within an (inclusive, Dhaka) date range. */
export async function confirmationsReport({ from, to } = {}) {
  const bounds = dhakaBounds(from, to);
  const range = {
    ...(bounds.from ? { $gte: bounds.from } : {}),
    ...(bounds.to ? { $lte: bounds.to } : {}),
  };

  const rows = await Order.aggregate([
    { $match: { confirmedAt: { $ne: null, ...range } } },
    { $group: { _id: '$confirmedBy', orders: { $sum: 1 }, value: { $sum: '$total' } } },
    { $sort: { orders: -1 } },
  ]);

  const users = await User.find({ _id: { $in: rows.map((r) => r._id).filter(Boolean) } })
    .select('name')
    .lean();
  const names = new Map(users.map((u) => [String(u._id), u.name]));

  return rows.map((r) => ({
    userId: r._id ? String(r._id) : null,
    name: r._id ? names.get(String(r._id)) ?? 'Deleted user' : 'Unknown',
    orders: r.orders,
    value: r.value,
  }));
}
