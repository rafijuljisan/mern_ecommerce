import { ApiError } from '../../utils/ApiError.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as service from './notifications.service.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const positiveInt = (value, fallback, max) => {
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.min(n, max);
};

const flag = (value) => value === '1' || value === 'true';

export const list = asyncHandler(async (req, res) => {
  const { items, meta } = await service.list(req.user._id, {
    page: positiveInt(req.query.page, 1, 100000),
    limit: positiveInt(req.query.limit, 10, 50),
    unreadOnly: flag(req.query.unread),
  });
  res.json({ success: true, data: items, meta });
});

/** Cheap endpoint the bell polls. */
export const unreadCount = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { unreadCount: await service.unreadCount(req.user._id) } });
});

export const markRead = asyncHandler(async (req, res) => {
  const id = String(req.params.id).toLowerCase();
  if (!UUID_RE.test(id)) throw ApiError.notFound('Notification not found.');

  res.json({ success: true, data: await service.markRead(req.user._id, id) });
});

export const markAllRead = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.markAllRead(req.user._id) });
});

export const clearAll = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.clearAll(req.user._id) });
});