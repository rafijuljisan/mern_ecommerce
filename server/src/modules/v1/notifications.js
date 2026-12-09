import { Notification } from '../../models/Notification.js';
import { ApiError } from '../../utils/ApiError.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { v1NotFound } from './errors.js';
import { paginate } from './paginate.js';
import { notificationResource } from './resources.js';

/**
 * In-app notification bell. Every query is scoped to the authenticated user, so one admin can never
 * read or modify another admin's notifications.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const unreadCountOf = (user) => Notification.countDocuments({ notifiable: user._id, readAt: null });

/** Laravel's whereUuid('id'): /notifications/{id}/read only matches a UUID, anything else is a 404. */
export const uuidParam = (req, res, next) => (UUID.test(req.params.id) ? next() : v1NotFound(req, res, next));

export const index = asyncHandler(async (req, res) => {
  const perPage = req.query.per_page ?? 20;
  const page = req.query.page ?? 1;
  const filter = { notifiable: req.user._id, ...(req.query.unread ? { readAt: null } : {}) };

  const [rows, total, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * perPage)
      .limit(perPage)
      .lean(),
    Notification.countDocuments(filter),
    unreadCountOf(req.user),
  ]);

  res.json({ ...paginate({ req, items: rows.map(notificationResource), page, perPage, total }), unread_count: unreadCount });
});

export const unreadCount = asyncHandler(async (req, res) => {
  res.json({ unread_count: await unreadCountOf(req.user) });
});

export const markRead = asyncHandler(async (req, res) => {
  const uuid = req.params.id.toLowerCase();
  const row = await Notification.findOne({ uuid, notifiable: req.user._id }).lean();
  if (!row) throw new ApiError(404, `No query results for model [Illuminate\\Notifications\\DatabaseNotification] ${uuid}`);

  if (!row.readAt) {
    row.readAt = new Date();
    await Notification.updateOne({ _id: row._id, readAt: null }, { $set: { readAt: row.readAt } });
  }

  res.json({ data: notificationResource(row), unread_count: await unreadCountOf(req.user) });
});

export const markAllRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ notifiable: req.user._id, readAt: null }, { $set: { readAt: new Date() } });
  res.json({ unread_count: 0 });
});

export const destroyAll = asyncHandler(async (req, res) => {
  await Notification.deleteMany({ notifiable: req.user._id });
  res.json({ unread_count: 0 });
});