import { SearchLog } from '../models/SearchLog.js';

/** Port of the SearchLog model helpers: record, recent, popular, clear. */
const KEY_PATTERN = /^[a-f0-9]{32}$/;
const DAY_MS = 86_400_000;

const clean = (query) => String(query ?? '').replace(/\s+/g, ' ').trim().slice(0, 150);
const validKey = (value) => (typeof value === 'string' && KEY_PATTERN.test(value) ? value : null);

/** Logged-in people are matched by user, guests by their visitor key. null = nobody to match. */
function ownerFilter({ userId, visitorKey }) {
  if (userId) return { user: userId };
  const key = validKey(visitorKey);
  return key ? { user: null, visitorKey: key } : null;
}

export async function recordSearch({ query, resultsCount = 0, visitorKey, userId = null }) {
  const term = clean(query);
  if (!term) return;

  await SearchLog.create({
    query: term,
    queryNormalized: term.toLowerCase(),
    user: userId,
    visitorKey: userId ? null : validKey(visitorKey),
    resultsCount: Math.max(0, Math.min(Number.parseInt(resultsCount, 10) || 0, 100_000)),
  });
}

/** Most recent distinct searches of this person, newest first. */
export async function recentSearches({ userId, visitorKey, limit = 6 }) {
  const owner = ownerFilter({ userId, visitorKey });
  if (!owner) return [];

  const rows = await SearchLog.aggregate([
    { $match: owner },
    { $sort: { createdAt: -1 } },
    { $group: { _id: '$queryNormalized', query: { $first: '$query' }, last: { $first: '$createdAt' } } },
    { $sort: { last: -1 } },
    { $limit: limit },
  ]);
  return rows.map((row) => row.query);
}

export async function clearSearches({ userId, visitorKey }) {
  const owner = ownerFilter({ userId, visitorKey });
  if (owner) await SearchLog.deleteMany(owner);
}

/** Most searched terms of the last N days, ignoring searches that found nothing. */
export async function popularSearches({ days = 30, limit = 8 } = {}) {
  const rows = await SearchLog.aggregate([
    { $match: { createdAt: { $gte: new Date(Date.now() - days * DAY_MS) }, resultsCount: { $gt: 0 } } },
    { $group: { _id: '$queryNormalized', query: { $last: '$query' }, count: { $sum: 1 } } },
    { $sort: { count: -1, _id: 1 } },
    { $limit: limit },
  ]);
  return rows.map((row) => row.query);
}