import { Notification } from '../../models/Notification.js';
import { Order } from '../../models/Order.js';
import { ApiError } from '../../utils/ApiError.js';
import { buildMeta } from '../../utils/pagination.js';
import { orderIdOf, presentNotification } from './notifications.presenter.js';

/**
 * The id the admin order page (/orders/:id -> GET /api/admin/orders/:id) expects.
 * If that endpoint looks orders up by the integer id instead, change this to:
 *   (order) => String(order.numericId)
 */
const orderRefOf = (order) => String(order._id);

/** Maps the integer order ids found in these rows to the admin order page id (one query for the whole page). */
async function loadOrderRefs(rows) {
  const ids = [...new Set(rows.map(orderIdOf).filter((id) => id !== null))];
  if (!ids.length) return new Map();

  const orders = await Order.find({ numericId: { $in: ids } })
    .select('_id numericId')
    .lean();

  return new Map(orders.map((order) => [order.numericId, orderRefOf(order)]));
}

export const unreadCount = (userId) => Notification.countDocuments({ notifiable: userId, readAt: null });

/** Newest first. Every query is scoped to the signed-in user. */
export async function list(userId, { page, limit, unreadOnly }) {
  const filter = { notifiable: userId, ...(unreadOnly ? { readAt: null } : {}) };

  const [rows, total, unread] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Notification.countDocuments(filter),
    unreadCount(userId),
  ]);

  const refs = await loadOrderRefs(rows);

  return {
    items: rows.map((row) => presentNotification(row, refs)),
    meta: { ...buildMeta(page, limit, total), unreadCount: unread },
  };
}

/** Marks one entry read. Idempotent: an already-read entry is returned unchanged. */
export async function markRead(userId, uuid) {
  const updated = await Notification.findOneAndUpdate(
    { uuid, notifiable: userId, readAt: null },
    { $set: { readAt: new Date() } },
    { new: true }
  ).lean();

  const row = updated ?? (await Notification.findOne({ uuid, notifiable: userId }).lean());
  if (!row) throw ApiError.notFound('Notification not found.');

  const refs = await loadOrderRefs([row]);
  return { item: presentNotification(row, refs), unreadCount: await unreadCount(userId) };
}

export async function markAllRead(userId) {
  await Notification.updateMany({ notifiable: userId, readAt: null }, { $set: { readAt: new Date() } });
  return { unreadCount: 0 };
}

export async function clearAll(userId) {
  await Notification.deleteMany({ notifiable: userId });
  return { unreadCount: 0 };
}