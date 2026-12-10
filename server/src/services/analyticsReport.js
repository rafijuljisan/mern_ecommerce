import { STATUS_FLOW, statusColor, statusLabel } from '../config/orderStatus.js';
import { Order } from '../models/Order.js';
import { User } from '../models/User.js';
import { cleanDate, dhakaBounds, dhakaToday } from '../utils/dhaka.js';
import { round2 } from '../utils/money.js';
import { sourceLabel } from './trafficSource.js';

/**
 * Reports & Analytics (port of Laravel's Analytics component + AnalyticsReportController).
 * All periods are Dhaka calendar days; the week runs Saturday to Friday.
 *
 * Revenue basis:
 *   sales (default) every order except cancelled / returned, the same rule as the dashboard
 *   paid            only orders whose paymentStatus is "paid" (Laravel's rule)
 */
const DAY_MS = 86_400_000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const PERIODS = ['daily', 'weekly', 'monthly', 'yearly', 'custom'];
export const BASES = ['sales', 'paid'];

const REVENUE_COND = {
  sales: { $not: [{ $in: ['$status', ['cancelled', 'returned']] }] },
  paid: { $eq: ['$paymentStatus', 'paid'] },
};
export const revenueCond = (basis) => REVENUE_COND[basis] ?? REVENUE_COND.sales;

const BUCKET_FORMATS = { hour: '%Y-%m-%dT%H', day: '%Y-%m-%d', month: '%Y-%m' };
const bucketOf = (groupBy) => ({ $dateToString: { format: BUCKET_FORMATS[groupBy], date: '$createdAt', timezone: 'Asia/Dhaka' } });

/* ------------------------------------------- date helpers ------------------------------------------- */

const pad = (n) => String(n).padStart(2, '0');
const toUtc = (day) => new Date(`${day}T00:00:00Z`);
const shiftDay = (day, amount) => new Date(toUtc(day).getTime() + amount * DAY_MS).toISOString().slice(0, 10);
const diffDays = (from, to) => Math.round((toUtc(to) - toUtc(from)) / DAY_MS);
const weekStartOf = (day) => shiftDay(day, -((toUtc(day).getUTCDay() + 1) % 7));
const monthEndOf = (day) => new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)), 0)).toISOString().slice(0, 10);
const startOf = (day) => dhakaBounds(day, day).from;
const endOf = (day) => dhakaBounds(day, day).to;
const longDay = (day) => `${Number(day.slice(8))} ${MONTHS[Number(day.slice(5, 7)) - 1]} ${day.slice(0, 4)}`;

const change = (current, previous) => {
  if (previous > 0) return Math.round(((current - previous) / previous) * 1000) / 10;
  return current > 0 ? 100 : 0;
};

/**
 * @param {{ period?: string, from?: string, to?: string }} query
 * @returns the Dhaka-day range, the equal-length range right before it, and how charts are bucketed
 */
export function resolveRange({ period = 'monthly', from, to } = {}) {
  const today = dhakaToday();
  let kind = PERIODS.includes(period) ? period : 'monthly';
  let start;
  let end;

  if (kind === 'daily') {
    start = today;
    end = today;
  } else if (kind === 'weekly') {
    start = weekStartOf(today);
    end = shiftDay(start, 6);
  } else if (kind === 'yearly') {
    start = `${today.slice(0, 4)}-01-01`;
    end = `${today.slice(0, 4)}-12-31`;
  } else if (kind === 'custom' && cleanDate(from) && cleanDate(to)) {
    const a = cleanDate(from);
    const b = cleanDate(to);
    start = a <= b ? a : b;
    end = a <= b ? b : a;
    if (diffDays(start, end) > 730) start = shiftDay(end, -730);
  } else {
    kind = 'monthly';
    start = `${today.slice(0, 7)}-01`;
    end = monthEndOf(start);
  }

  const days = diffDays(start, end) + 1;
  const prevEnd = shiftDay(start, -1);
  const prevStart = shiftDay(start, -days);

  return {
    period: kind,
    fromDay: start,
    toDay: end,
    days,
    from: startOf(start),
    to: endOf(end),
    prev: { fromDay: prevStart, toDay: prevEnd, from: startOf(prevStart), to: endOf(prevEnd) },
    groupBy: days === 1 ? 'hour' : days > 93 ? 'month' : 'day',
    label: start === end ? longDay(start) : `${longDay(start)} – ${longDay(end)}`,
  };
}

/** Chart buckets between the range start and today (the future is not drawn). */
function buildBuckets(range) {
  const today = dhakaToday();
  const last = range.toDay < today ? range.toDay : today;
  const end = last < range.fromDay ? range.fromDay : last;

  if (range.groupBy === 'hour') {
    const hours = range.fromDay === today ? ((new Date().getUTCHours() + 6) % 24) + 1 : 24;
    return Array.from({ length: hours }, (_, h) => ({ key: `${range.fromDay}T${pad(h)}`, label: `${h % 12 || 12}${h < 12 ? 'am' : 'pm'}` }));
  }

  if (range.groupBy === 'month') {
    const buckets = [];
    let year = Number(range.fromDay.slice(0, 4));
    let month = Number(range.fromDay.slice(5, 7));
    const endYear = Number(end.slice(0, 4));
    const endMonth = Number(end.slice(5, 7));

    while (year < endYear || (year === endYear && month <= endMonth)) {
      buckets.push({ key: `${year}-${pad(month)}`, label: `${MONTHS[month - 1]} ${year}` });
      month += 1;
      if (month > 12) {
        month = 1;
        year += 1;
      }
    }
    return buckets;
  }

  const buckets = [];
  for (let day = range.fromDay; day <= end; day = shiftDay(day, 1)) {
    buckets.push({ key: day, label: `${Number(day.slice(8))} ${MONTHS[Number(day.slice(5, 7)) - 1]}` });
  }
  return buckets;
}

/* ------------------------------------------- aggregations ------------------------------------------- */

const inRange = (range) => ({ createdAt: { $gte: range.from, $lte: range.to } });

async function orderTotals(range, cond) {
  const [row] = await Order.aggregate([
    { $match: inRange(range) },
    {
      $group: {
        _id: null,
        orders: { $sum: 1 },
        revenue: { $sum: { $cond: [cond, '$total', 0] } },
        revenueOrders: { $sum: { $cond: [cond, 1, 0] } },
      },
    },
  ]);

  const revenue = Number(row?.revenue ?? 0);
  const revenueOrders = row?.revenueOrders ?? 0;
  return { orders: row?.orders ?? 0, revenue, avgOrder: revenueOrders > 0 ? revenue / revenueOrders : 0 };
}

const countNewCustomers = (range) => User.countDocuments({ isAdmin: false, createdAt: { $gte: range.from, $lte: range.to } });

async function revenueSeries(range, buckets, cond) {
  const rows = await Order.aggregate([
    { $match: inRange(range) },
    { $group: { _id: bucketOf(range.groupBy), orders: { $sum: 1 }, revenue: { $sum: { $cond: [cond, '$total', 0] } } } },
  ]);

  const byKey = new Map(rows.map((row) => [row._id, row]));
  return {
    labels: buckets.map((b) => b.label),
    revenue: buckets.map((b) => round2(byKey.get(b.key)?.revenue ?? 0)),
    orders: buckets.map((b) => byKey.get(b.key)?.orders ?? 0),
  };
}

async function customerSeries(range, buckets) {
  const rows = await User.aggregate([
    { $match: { isAdmin: false, createdAt: { $gte: range.from, $lte: range.to } } },
    { $group: { _id: bucketOf(range.groupBy), count: { $sum: 1 } } },
  ]);

  const byKey = new Map(rows.map((row) => [row._id, row.count]));
  return { labels: buckets.map((b) => b.label), counts: buckets.map((b) => byKey.get(b.key) ?? 0) };
}

async function statusBreakdown(range) {
  const rows = await Order.aggregate([{ $match: inRange(range) }, { $group: { _id: '$status', count: { $sum: 1 } } }]);
  const counts = new Map(rows.map((row) => [row._id, row.count]));
  const total = rows.reduce((sum, row) => sum + row.count, 0);

  return {
    total,
    items: STATUS_FLOW.map((key) => ({
      key,
      label: statusLabel(key),
      color: statusColor(key),
      count: counts.get(key) ?? 0,
      percent: total > 0 ? Math.round(((counts.get(key) ?? 0) / total) * 1000) / 10 : 0,
    })),
  };
}

async function paymentMethods(range, cond) {
  const rows = await Order.aggregate([
    { $match: inRange(range) },
    { $group: { _id: { $ifNull: ['$paymentMethod', 'other'] }, orders: { $sum: 1 }, revenue: { $sum: { $cond: [cond, '$total', 0] } } } },
    { $sort: { orders: -1, _id: 1 } },
  ]);
  return rows.map((row) => ({ method: row._id, orders: row.orders, revenue: round2(row.revenue) }));
}

async function topCities(range, cond, limit = 10) {
  const rows = await Order.aggregate([
    { $match: { ...inRange(range), city: { $nin: [null, ''] } } },
    {
      $group: {
        _id: { $toLower: { $trim: { input: '$city' } } },
        name: { $first: '$city' },
        orders: { $sum: 1 },
        revenue: { $sum: { $cond: [cond, '$total', 0] } },
      },
    },
    { $sort: { orders: -1, _id: 1 } },
    { $limit: limit },
  ]);
  return rows.map((row) => ({ city: String(row.name).trim(), orders: row.orders, revenue: round2(row.revenue) }));
}

/** limit = null returns every product (used by the CSV export). */
export async function bestSelling(range, cond, limit = 10) {
  const rows = await Order.aggregate([
    { $match: { ...inRange(range), $expr: cond } },
    { $unwind: '$items' },
    {
      $group: {
        _id: { $ifNull: ['$items.product', '$items.productName'] },
        name: { $first: '$items.productName' },
        quantity: { $sum: '$items.quantity' },
        revenue: { $sum: '$items.subtotal' },
        orderIds: { $addToSet: '$_id' },
      },
    },
    { $project: { name: 1, quantity: 1, revenue: 1, orders: { $size: '$orderIds' } } },
    { $sort: { quantity: -1, revenue: -1 } },
    ...(limit ? [{ $limit: limit }] : []),
  ]);
  return rows.map((row) => ({ name: row.name, quantity: row.quantity, orders: row.orders, revenue: round2(row.revenue) }));
}

/**
 * Orders and revenue per traffic source (the data behind the "source cards").
 * @param {{ from?: Date|null, to?: Date|null }} window open-ended when a bound is missing
 */
export async function trafficSourceStats({ from = null, to = null } = {}, basis = 'sales') {
  const cond = revenueCond(basis);
  const match = from || to ? { createdAt: { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) } } : {};

  const rows = await Order.aggregate([
    { $match: match },
    {
      $group: {
        _id: { source: { $ifNull: ['$trafficSource', 'unknown'] }, status: '$status' },
        orders: { $sum: 1 },
        revenue: { $sum: { $cond: [cond, '$total', 0] } },
      },
    },
  ]);

  const bySource = new Map();
  for (const { _id, orders, revenue } of rows) {
    const entry = bySource.get(_id.source) ?? { key: _id.source, orders: 0, revenue: 0, delivered: 0, lost: 0 };
    entry.orders += orders;
    entry.revenue += revenue;
    if (_id.status === 'delivered') entry.delivered += orders;
    if (_id.status === 'cancelled' || _id.status === 'returned') entry.lost += orders;
    bySource.set(_id.source, entry);
  }

  const total = [...bySource.values()].reduce((sum, entry) => sum + entry.orders, 0);

  const items = [...bySource.values()]
    .map((entry) => {
      const finished = entry.delivered + entry.lost;
      return {
        key: entry.key,
        label: sourceLabel(entry.key === 'unknown' ? null : entry.key),
        orders: entry.orders,
        revenue: round2(entry.revenue),
        delivered: entry.delivered,
        lost: entry.lost,
        share: total > 0 ? Math.round((entry.orders / total) * 1000) / 10 : 0,
        successRate: finished > 0 ? Math.round((entry.delivered / finished) * 100) : null,
      };
    })
    .sort((a, b) => b.orders - a.orders || a.key.localeCompare(b.key));

  return { total, items };
}

async function topCampaigns(range, cond, limit = 10) {
  const rows = await Order.aggregate([
    { $match: { ...inRange(range), utmCampaign: { $nin: [null, ''] } } },
    {
      $group: {
        _id: '$utmCampaign',
        source: { $first: '$trafficSource' },
        orders: { $sum: 1 },
        revenue: { $sum: { $cond: [cond, '$total', 0] } },
      },
    },
    { $sort: { orders: -1, _id: 1 } },
    { $limit: limit },
  ]);
  return rows.map((row) => ({ campaign: row._id, source: sourceLabel(row.source), orders: row.orders, revenue: round2(row.revenue) }));
}

/** Real coupon usage from the orders (Laravel's version was a zero-filled stub). */
async function couponUsage(range, cond, limit = 20) {
  const rows = await Order.aggregate([
    { $match: { ...inRange(range), couponCode: { $nin: [null, ''] } } },
    {
      $group: {
        _id: '$couponCode',
        uses: { $sum: 1 },
        discount: { $sum: '$discount' },
        revenue: { $sum: { $cond: [cond, '$total', 0] } },
      },
    },
    { $sort: { uses: -1, _id: 1 } },
    { $limit: limit },
  ]);
  return rows.map((row) => ({ code: row._id, uses: row.uses, discount: round2(row.discount), revenue: round2(row.revenue) }));
}

const recentOrders = (range, limit = 30) =>
  Order.find(inRange(range))
    .sort({ createdAt: -1 })
    .limit(limit)
    .select('orderNumber createdAt customerName city total status paymentMethod trafficSource')
    .lean();

/* ---------------------------------------------- report ---------------------------------------------- */

/**
 * The whole Analytics page in one object.
 * @param {{ period?: string, from?: string, to?: string, basis?: string }} query
 */
export async function buildReport(query = {}, { includeOrders = false } = {}) {
  const range = resolveRange(query);
  const basis = BASES.includes(query.basis) ? query.basis : 'sales';
  const cond = revenueCond(basis);
  const buckets = buildBuckets(range);

  const [current, previous, customers, prevCustomers, revenueChart, customerChart, statuses, payments, cities, products, sources, campaigns, coupons, recent] =
    await Promise.all([
      orderTotals(range, cond),
      orderTotals(range.prev, cond),
      countNewCustomers(range),
      countNewCustomers(range.prev),
      revenueSeries(range, buckets, cond),
      customerSeries(range, buckets),
      statusBreakdown(range),
      paymentMethods(range, cond),
      topCities(range, cond),
      bestSelling(range, cond, 10),
      trafficSourceStats({ from: range.from, to: range.to }, basis),
      topCampaigns(range, cond),
      couponUsage(range, cond),
      includeOrders ? recentOrders(range) : Promise.resolve(null),
    ]);

  const kpi = (value, prev) => ({ value: round2(value), prev: round2(prev), change: change(value, prev) });

  return {
    range: {
      period: range.period,
      from: range.fromDay,
      to: range.toDay,
      label: range.label,
      groupBy: range.groupBy,
      prev: { from: range.prev.fromDay, to: range.prev.toDay },
    },
    basis,
    kpis: {
      revenue: kpi(current.revenue, previous.revenue),
      orders: kpi(current.orders, previous.orders),
      avgOrder: kpi(current.avgOrder, previous.avgOrder),
      newCustomers: kpi(customers, prevCustomers),
    },
    revenueChart,
    customerChart,
    statusBreakdown: statuses,
    paymentMethods: payments,
    topCities: cities,
    bestSelling: products,
    trafficSources: sources,
    campaigns,
    coupons,
    recentOrders: recent,
  };
}