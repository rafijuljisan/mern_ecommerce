import mongoose from 'mongoose';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as service from './activity.service.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const text = (value, max = 100) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

const positiveInt = (value, fallback, max) => {
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.min(n, max);
};

/** Tampered or invalid values are dropped, never thrown on. */
function parseQuery(query) {
  const from = text(query.from, 10);
  const to = text(query.to, 10);
  const causer = text(query.causer, 24);

  return {
    page: positiveInt(query.page, 1, 100000),
    limit: positiveInt(query.limit, 20, 100),
    search: text(query.search),
    logName: text(query.logName),
    causer: mongoose.isValidObjectId(causer) ? causer : '',
    from: DATE_RE.test(from) ? from : '',
    to: DATE_RE.test(to) ? to : '',
  };
}

export const list = asyncHandler(async (req, res) => {
  const { items, meta } = await service.list(parseQuery(req.query));
  res.json({ success: true, data: items, meta });
});

export const filters = asyncHandler(async (_req, res) => {
  res.json({ success: true, data: await service.filters() });
});