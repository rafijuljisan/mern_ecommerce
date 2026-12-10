import { PageView } from '../models/PageView.js';
import { VisitSession } from '../models/VisitSession.js';
import { dhakaBounds, dhakaToday } from '../utils/dhaka.js';
import { cacheRemember } from '../utils/memoryCache.js';

/**
 * Admin read side of the visitor tracking (port of Laravel's VisitorStats component).
 * Every "today / week / month" boundary follows the Dhaka calendar; the week runs Saturday to Friday.
 */
const DAY_MS = 86_400_000;
const LIVE_MS = 120_000; // a visitor counts as "live" if seen within 2 minutes

const RANGES = {
  today: { days: 1, label: 'Today' },
  '7d': { days: 7, label: 'Last 7 days' },
  '30d': { days: 30, label: 'Last 30 days' },
};

const shiftDay = (day, amount) => new Date(new Date(`${day}T00:00:00Z`).getTime() + amount * DAY_MS).toISOString().slice(0, 10);
const weekStartOf = (day) => shiftDay(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 1) % 7));
const startOf = (day) => dhakaBounds(day, day).from;
const endOf = (day) => dhakaBounds(day, day).to;

const cached = (key, ttlSeconds, loader) => cacheRemember(`visitors:${key}`, ttlSeconds * 1000, loader);

let regionNames = null;
try {
  regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
} catch {
  regionNames = null;
}

function countryName(code) {
  if (!code) return 'Unknown';
  try {
    return regionNames?.of(code) ?? code;
  } catch {
    return code;
  }
}

const capitalize = (value) => String(value ?? '').charAt(0).toUpperCase() + String(value ?? '').slice(1);

/* ----------------------------------------------- periods ----------------------------------------------- */

async function periodStats(from, to) {
  const [row] = await PageView.aggregate([
    { $match: { createdAt: { $gte: from, $lte: to } } },
    {
      $facet: {
        views: [{ $count: 'n' }],
        visitors: [{ $group: { _id: '$visitorKey' } }, { $count: 'n' }],
        sessions: [{ $group: { _id: '$visitSession' } }, { $count: 'n' }],
      },
    },
  ]);

  const n = (list) => list?.[0]?.n ?? 0;
  return { visitors: n(row?.visitors), pageViews: n(row?.views), sessions: n(row?.sessions) };
}

/** Lifetime totals come from the session table, so pruning page views never lowers them. */
async function lifetimeStats() {
  const [row] = await VisitSession.aggregate([
    {
      $facet: {
        visitors: [{ $group: { _id: '$visitorKey' } }, { $count: 'n' }],
        totals: [{ $group: { _id: null, sessions: { $sum: 1 }, pageViews: { $sum: '$pageViews' }, since: { $min: '$startedAt' } } }],
      },
    },
  ]);

  const totals = row?.totals?.[0];
  return {
    visitors: row?.visitors?.[0]?.n ?? 0,
    sessions: totals?.sessions ?? 0,
    pageViews: totals?.pageViews ?? 0,
    since: totals?.since ?? null,
  };
}

async function liveNow() {
  const since = new Date(Date.now() - LIVE_MS);

  const [row] = await VisitSession.aggregate([
    { $match: { lastSeenAt: { $gte: since } } },
    {
      $facet: {
        visitors: [{ $group: { _id: '$visitorKey' } }, { $count: 'n' }],
        pages: [
          { $match: { currentPath: { $ne: null } } },
          { $group: { _id: { path: '$currentPath', visitor: '$visitorKey' } } },
          { $group: { _id: '$_id.path', visitors: { $sum: 1 } } },
          { $sort: { visitors: -1, _id: 1 } },
          { $limit: 4 },
        ],
      },
    },
  ]);

  return {
    visitors: row?.visitors?.[0]?.n ?? 0,
    pages: (row?.pages ?? []).map((page) => ({ path: page._id, visitors: page.visitors })),
  };
}

/* ----------------------------------------------- panels ----------------------------------------------- */

/** Unique visitors per value of `key` (each visitor counted once per value). */
const visitorsBy = (match, key, limit) =>
  VisitSession.aggregate([
    { $match: match },
    { $group: { _id: { k: key, visitor: '$visitorKey' } } },
    { $group: { _id: '$_id.k', visitors: { $sum: 1 } } },
    { $sort: { visitors: -1, _id: 1 } },
    { $limit: limit },
  ]);

async function panels(from, to) {
  const match = { startedAt: { $gte: from, $lte: to } };

  const [pages, sources, devices, browsers, countries, cities] = await Promise.all([
    PageView.aggregate([
      { $match: { createdAt: { $gte: from, $lte: to } } },
      { $group: { _id: '$path', title: { $max: '$title' }, views: { $sum: 1 }, visitorSet: { $addToSet: '$visitorKey' } } },
      { $project: { title: 1, views: 1, visitors: { $size: '$visitorSet' } } },
      { $sort: { views: -1, _id: 1 } },
      { $limit: 10 },
    ]),
    visitorsBy(match, { source: '$source', medium: '$medium' }, 8),
    visitorsBy(match, '$device', 5),
    visitorsBy(match, '$browser', 8),
    visitorsBy(match, '$country', 8),
    visitorsBy({ ...match, city: { $ne: null } }, { city: '$city', country: '$country' }, 8),
  ]);

  return {
    pages: pages.map((row) => ({ path: row._id, title: row.title ?? null, views: row.views, visitors: row.visitors })),
    sources: sources.map((row) => ({ label: row._id.source || 'Direct', meta: row._id.medium, visitors: row.visitors })),
    devices: devices.map((row) => ({ label: capitalize(row._id), visitors: row.visitors })),
    browsers: browsers.map((row) => ({ label: row._id || 'Other', visitors: row.visitors })),
    countries: countries.map((row) => ({ code: row._id ?? null, label: countryName(row._id), visitors: row.visitors })),
    cities: cities.map((row) => ({
      label: row._id.country ? `${row._id.city}, ${row._id.country}` : row._id.city,
      visitors: row.visitors,
    })),
  };
}

/** Visitors and page views per Dhaka day, with empty days filled in. */
async function dailyTrend(from, to, fromDay, toDay) {
  const rows = await PageView.aggregate([
    { $match: { createdAt: { $gte: from, $lte: to } } },
    {
      $group: {
        _id: { day: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Dhaka' } }, visitor: '$visitorKey' },
        views: { $sum: 1 },
      },
    },
    { $group: { _id: '$_id.day', visitors: { $sum: 1 }, views: { $sum: '$views' } } },
  ]);

  const byDay = new Map(rows.map((row) => [row._id, row]));
  const points = [];
  for (let day = fromDay; day <= toDay; day = shiftDay(day, 1)) {
    const row = byDay.get(day);
    points.push({ date: day, visitors: row?.visitors ?? 0, pageViews: row?.views ?? 0 });
  }
  return points;
}

/* ------------------------------------------------ public ------------------------------------------------ */

/** @param {'today'|'7d'|'30d'} rangeKey range used by the breakdown panels and the trend */
export async function getVisitorStats(rangeKey = '7d') {
  const key = RANGES[rangeKey] ? rangeKey : '7d';
  const { days, label } = RANGES[key];

  const now = new Date();
  const today = dhakaToday();
  const yesterday = shiftDay(today, -1);
  const weekStart = weekStartOf(today);
  const monthStart = `${today.slice(0, 7)}-01`;
  const rangeFromDay = shiftDay(today, 1 - days);
  const rangeFrom = startOf(rangeFromDay);

  const [live, todayStats, yesterdayStats, weekStats, monthStats, total, rangeTotals, panelData, trend] = await Promise.all([
    liveNow(),
    cached(`today:${today}`, 15, () => periodStats(startOf(today), now)),
    cached(`yesterday:${today}`, 300, () => periodStats(startOf(yesterday), endOf(yesterday))),
    cached(`week:${weekStart}:${today}`, 60, () => periodStats(startOf(weekStart), now)),
    cached(`month:${monthStart}:${today}`, 60, () => periodStats(startOf(monthStart), now)),
    cached('total', 60, lifetimeStats),
    cached(`range:${key}:${today}`, 60, () => periodStats(rangeFrom, now)),
    cached(`panels:${key}:${today}`, 60, () => panels(rangeFrom, now)),
    cached(`trend:${key}:${today}`, 60, () => dailyTrend(rangeFrom, now, rangeFromDay, today)),
  ]);

  return {
    today,
    live,
    periods: { today: todayStats, yesterday: yesterdayStats, week: weekStats, month: monthStats, total },
    trackingSince: total.since,
    range: { key, label, days, ...rangeTotals },
    panels: panelData,
    trend,
  };
}