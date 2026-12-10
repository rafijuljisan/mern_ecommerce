import mongoose from 'mongoose';
import { ApiError } from '../../utils/ApiError.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as service from './conversions.service.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const STATUSES = ['pending', 'sent', 'failed'];
const PLATFORMS = ['facebook', 'tiktok'];
const MAX_RESEND_IDS = 200;

const text = (value, max = 100) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const oneOf = (value, allowed) => (allowed.includes(value) ? value : '');

const positiveInt = (value, fallback, max) => {
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.min(n, max);
};

/** Tampered or invalid values are dropped, never thrown on. */
function parseQuery(query) {
  const from = text(query.from, 10);
  const to = text(query.to, 10);

  return {
    page: positiveInt(query.page, 1, 100000),
    limit: positiveInt(query.limit, 20, 100),
    search: text(query.search),
    status: oneOf(text(query.status, 20), STATUSES),
    platform: oneOf(text(query.platform, 20), PLATFORMS),
    eventName: text(query.eventName),
    from: DATE_RE.test(from) ? from : '',
    to: DATE_RE.test(to) ? to : '',
  };
}

function parseIds(body) {
  const raw = Array.isArray(body?.ids) ? body.ids : [];
  const ids = [...new Set(raw.map(String))].filter((id) => mongoose.isValidObjectId(id));

  if (ids.length === 0) throw ApiError.badRequest('Select at least one event.');
  if (ids.length > MAX_RESEND_IDS) throw ApiError.badRequest(`You can re-queue up to ${MAX_RESEND_IDS} events at once.`);

  return ids;
}

export const list = asyncHandler(async (req, res) => {
  const { items, meta } = await service.list(parseQuery(req.query));
  res.json({ success: true, data: items, meta });
});

export const summary = asyncHandler(async (_req, res) => {
  res.json({ success: true, data: await service.summary() });
});

export const show = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw ApiError.notFound('Event not found.');
  res.json({ success: true, data: await service.getById(req.params.id) });
});

export const resend = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.resend(parseIds(req.body)) });
});

export const resendFailed = asyncHandler(async (_req, res) => {
  res.json({ success: true, data: await service.resendFailed() });
});