import { STATUS_FLOW, statusColor, statusLabel } from '../../config/orderStatus.js';
import { Order } from '../../models/Order.js';
import { User } from '../../models/User.js';
import { dhakaBounds, dhakaToday } from '../../utils/dhaka.js';
import { round2 } from '../../utils/money.js';

/**
 * Port of App\Livewire\Admin\Dashboard.
 * Every "today / this month / this week" figure follows Dhaka calendar days.
 */

/** Orders that never produced (or no longer produce) revenue. */
const NON_SALE_STATUSES = ['cancelled', 'returned'];
const SALE_MATCH = { status: { $nin: NON_SALE_STATUSES } };

const DAY_MS = 86_400_000;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/* ------------------------------ Dhaka calendar-day helpers ------------------------------ */

const toUtc = (day) => new Date(`${day}T00:00:00.000Z`);
const addDays = (day, n) => new Date(toUtc(day).getTime() + n * DAY_MS).toISOString().slice(0, 10);
const weekdayOf = (day) => toUtc(day).getUTCDay(); // 0 = Sunday ... 6 = Saturday

/** The week runs Saturday to Friday (Carbon::startOfWeek(SATURDAY)). */
const weekStartOf = (day) => addDays(day, -((weekdayOf(day) + 1) % 7));

function monthRanges(today) {
  const monthStart = `${today.slice(0, 7)}-01`;
  const lastMonthEnd = addDays(monthStart, -1);
  const lastMonthStart = `${lastMonthEnd.slice(0, 7)}-01`;
  return { monthStart, lastMonthStart, lastMonthEnd };
}

/* ----------------------------------------- sales ----------------------------------------- */

const within = ({ from, to }) => ({ $and: [{ $gte: ['$createdAt', from] }, { $lte: ['$createdAt', to] }] });
const sumWhen = (range) => ({ $sum: { $cond: [within(range), '$total', 0] } });

async function salesByMethod({ from, to }) {
  const rows = await Order.aggregate([
    { $match: { ...SALE_MATCH, createdAt: { $gte: from, $lte: to } } },
    { $group: { _id: '$paymentMethod', total: { $sum: '$total' } } },
    { $sort: { total: -1 } },
  ]);
  return rows.map((row) => ({ method: row._id || 'other', total: round2(row.total) }));
}

async function salesSection(today) {
  const { monthStart, lastMonthStart, lastMonthEnd } = monthRanges(today);
  const yesterday = addDays(today, -1);

  const ranges = {
    today: dhakaBounds(today, today),
    yesterday: dhakaBounds(yesterday, yesterday),
    month: dhakaBounds(monthStart, today),
    lastMonth: dhakaBounds(lastMonthStart, lastMonthEnd),
  };

  const [[totals], todayByMethod, yesterdayByMethod] = await Promise.all([
    Order.aggregate([
      { $match: SALE_MATCH },
      {
        $group: {
          _id: null,
          allTime: { $sum: '$total' },
          today: sumWhen(ranges.today),
          yesterday: sumWhen(ranges.yesterday),
          month: sumWhen(ranges.month),
          lastMonth: sumWhen(ranges.lastMonth),
        },
      },
    ]),
    salesByMethod(ranges.today),
    salesByMethod(ranges.yesterday),
  ]);

  return {
    today: round2(totals?.today ?? 0),
    yesterday: round2(totals?.yesterday ?? 0),
    month: round2(totals?.month ?? 0),
    lastMonth: round2(totals?.lastMonth ?? 0),
    allTime: round2(totals?.allTime ?? 0),
    todayByMethod,
    yesterdayByMethod,
  };
}

/* ----------------------------------------- orders ----------------------------------------- */

async function ordersSection(canSales) {
  const [byStatus, recent, pendingRows] = await Promise.all([
    Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Order.find()
      .sort({ createdAt: -1 })
      .limit(6)
      .select('numericId orderNumber customerName customerEmail paymentMethod total status createdAt items')
      .lean(),
    // The pending amount is a money figure, so it also needs the "sales" permission.
    canSales
      ? Order.aggregate([{ $match: { status: 'pending' } }, { $group: { _id: null, total: { $sum: '$total' } } }])
      : Promise.resolve(null),
  ]);

  const counts = Object.fromEntries(byStatus.map((row) => [row._id, row.count]));
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);

  return {
    total,
    pending: counts.pending ?? 0,
    pendingValue: pendingRows ? round2(pendingRows[0]?.total ?? 0) : null,
    processing: counts.processing ?? 0,
    delivered: counts.delivered ?? 0,
    statusBreakdown: STATUS_FLOW.map((key) => ({
      key,
      label: statusLabel(key),
      color: statusColor(key),
      count: counts[key] ?? 0,
    })),
    recent: recent.map((order) => ({
      id: order.numericId ?? String(order._id),
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      customerEmail: order.customerEmail ?? null,
      paymentMethod: order.paymentMethod ?? null,
      total: Number(order.total),
      status: order.status,
      statusLabel: statusLabel(order.status),
      statusColor: statusColor(order.status),
      itemsCount: (order.items ?? []).length,
      createdAt: order.createdAt,
    })),
  };
}

/* ---------------------------------------- products ---------------------------------------- */

async function bestSellingProducts() {
  const rows = await Order.aggregate([
    { $match: SALE_MATCH },
    { $unwind: '$items' },
    { $match: { 'items.product': { $ne: null } } },
    { $group: { _id: '$items.productName', quantity: { $sum: '$items.quantity' } } },
    { $sort: { quantity: -1 } },
    { $limit: 5 },
  ]);
  return rows.map((row) => ({ name: row._id, quantity: row.quantity }));
}

/* ---------------------------------------- customers ---------------------------------------- */

async function recentCustomers() {
  const users = await User.find({ isAdmin: false }).sort({ createdAt: -1 }).limit(9).select('name email createdAt').lean();
  return users.map((user) => ({ id: String(user._id), name: user.name, email: user.email, createdAt: user.createdAt }));
}

/* ------------------------------------------ weekly ------------------------------------------ */

async function weeklySection(today, { sales, orders }) {
  const start = weekStartOf(today);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));

  const { from } = dhakaBounds(days[0], days[0]);
  const { to } = dhakaBounds(days[6], days[6]);

  const rows = await Order.aggregate([
    { $match: { createdAt: { $gte: from, $lte: to } } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Dhaka' } },
        orders: { $sum: 1 },
        sales: { $sum: { $cond: [{ $in: ['$status', NON_SALE_STATUSES] }, 0, '$total'] } },
      },
    },
  ]);

  const byDay = new Map(rows.map((row) => [row._id, row]));

  return {
    labels: days.map((day) => WEEKDAYS[weekdayOf(day)]),
    dates: days,
    // Only expose the series the user is allowed to see.
    sales: sales ? days.map((day) => round2(byDay.get(day)?.sales ?? 0)) : null,
    orders: orders ? days.map((day) => byDay.get(day)?.orders ?? 0) : null,
  };
}

/* ------------------------------------------ public ------------------------------------------ */

/** Builds only the sections this user may see, so restricted data never reaches the browser. */
export async function getDashboard(user) {
  const allowed = {
    sales: user.can('dashboard.sales'),
    orders: user.can('dashboard.orders'),
    products: user.can('dashboard.products'),
    customers: user.can('dashboard.customers'),
  };

  const today = dhakaToday();

  const [sales, orders, bestSelling, customers, weekly] = await Promise.all([
    allowed.sales ? salesSection(today) : null,
    allowed.orders ? ordersSection(allowed.sales) : null,
    allowed.products ? bestSellingProducts() : null,
    allowed.customers ? recentCustomers() : null,
    allowed.sales || allowed.orders ? weeklySection(today, allowed) : null,
  ]);

  return {
    today,
    permissions: allowed,
    sales,
    orders,
    products: bestSelling ? { bestSelling } : null,
    customers: customers ? { recent: customers } : null,
    weekly,
  };
}