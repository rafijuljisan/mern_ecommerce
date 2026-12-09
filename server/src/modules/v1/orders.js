import { CourierTrackingEvent } from '../../models/CourierTrackingEvent.js';
import { Order } from '../../models/Order.js';
import { OrderNote } from '../../models/OrderNote.js';
import { OrderStatusHistory } from '../../models/OrderStatusHistory.js';
import { Product } from '../../models/Product.js';
import { ApiError } from '../../utils/ApiError.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { formatDhaka, parseDhakaDate } from '../../utils/dhaka.js';
import { normalizeBdPhone } from '../../utils/bdPhone.js';
import { latestTrackingFor } from '../../services/courierTracking.js';
import { currentReturnRequest } from '../../services/returnRequests.js';
import { notifyNoteAdded } from '../../services/orderNoteNotifications.js';
import { sourceLabel } from '../../services/trafficSource.js';
import { captureConfirmation, confirmationNoteBody } from '../orders/orders.confirm.js';
import { buildOrderFilter } from '../orders/orders.filters.js';
import { HEAVY_LIST_FIELDS } from '../orders/orders.service.js';
import { fieldError } from './errors.js';
import { loadByNumericId } from './ids.js';
import { paginate } from './paginate.js';
import { orderListResource, orderResource } from './resources.js';

const SORT_FIELDS = {
  created_at: 'createdAt',
  total: 'total',
  status: 'status',
  customer_name: 'customerName',
  order_number: 'orderNumber',
  payment_method: 'paymentMethod',
};

/** Route model binding: /orders/{order} with an integer id. */
export const bindOrder = async (req, _res, next, raw) => {
  try {
    req.order = await loadByNumericId(Order, raw);
    next();
  } catch (err) {
    next(err);
  }
};

/** Loads everything the detail screen needs and renders OrderResource. */
export async function buildOrderResource(orderId, user) {
  const order = await Order.findById(orderId)
    .populate('shippingZone', 'numericId name')
    .populate('purchaseConfirmedBy', 'name')
    .lean();

  const canViewNotes = Boolean(user.can('orders.notes'));
  const canAddNotes = canViewNotes && Boolean(user.can('orders.edit'));

  const productIds = (order.items ?? []).map((i) => i.product).filter(Boolean);

  const [products, notes, history, trackingEvents, returnRequest, historyRow] = await Promise.all([
    productIds.length ? Product.find({ _id: { $in: productIds } }).select('numericId weightGrams images').lean() : [],
    canViewNotes ? OrderNote.find({ order: order._id }).sort({ createdAt: -1, _id: -1 }).populate('user', 'name').lean() : [],
    OrderStatusHistory.find({ order: order._id }).select('status note createdAt').lean(),
    CourierTrackingEvent.find({ order: order._id }).sort({ eventAt: 1, _id: 1 }).lean(),
    currentReturnRequest(order),
    order.customerPhone
      ? Order.aggregate([
          { $match: { customerPhone: order.customerPhone, _id: { $ne: order._id } } },
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              cancelled: { $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] } },
              returned: { $sum: { $cond: [{ $eq: ['$status', 'returned'] }, 1, 0] } },
              delivered: { $sum: { $cond: [{ $eq: ['$status', 'delivered'] }, 1, 0] } },
            },
          },
        ])
      : [],
  ]);

  const row = historyRow[0];
  return orderResource(order, {
    user,
    products: new Map(products.map((p) => [String(p._id), p])),
    notes,
    history,
    trackingEvents,
    returnRequest,
    customerHistory: { total: row?.total ?? 0, cancelled: row?.cancelled ?? 0, returned: row?.returned ?? 0, delivered: row?.delivered ?? 0 },
    canViewNotes,
    canAddNotes,
  });
}

export const respond = async (res, order, user, status = 200) => res.status(status).json({ data: await buildOrderResource(order._id, user) });

export const log = (order, status, note, user) =>
  OrderStatusHistory.create({ order: order._id, status, note: String(note).slice(0, 1000), user: user._id });

/** Moves the order to a new status; records the first confirmation (Order model's updating event). */
export async function moveTo(order, status, user) {
  const from = order.status;
  order.status = status;
  const confirmed = captureConfirmation(order, from, user);
  await order.save();
  if (confirmed) await OrderNote.create({ order: order._id, user: user._id, body: confirmationNoteBody(user, from) });
}

/* ---------------------------------- list / show ---------------------------------- */

export const index = asyncHandler(async (req, res) => {
  const q = req.query;
  const perPage = q.per_page ?? 15;
  const page = q.page ?? 1;

  const filter = buildOrderFilter({
    search: q.search,
    status: q.status,
    flagged: q.flagged,
    method: q.method,
    courier: q.courier,
    channel: q.channel,
    source: q.source,
    orderLimit: q.order_limit,
    // Follow Dhaka calendar days for the mobile app's date filter.
    dateStart: q.date_start?.slice(0, 10),
    dateEnd: q.date_end?.slice(0, 10),
  });

  const direction = q.sort_direction === 'asc' ? 1 : -1;
  const sortField = SORT_FIELDS[q.sort_field ?? 'created_at'];

  const [rows, total] = await Promise.all([
    Order.find(filter)
      .sort({ [sortField]: direction, _id: -1 })
      .skip((page - 1) * perPage)
      .limit(perPage)
      .select(HEAVY_LIST_FIELDS)
      .lean(),
    Order.countDocuments(filter),
  ]);

  const latest = await latestTrackingFor(rows.map((o) => o._id));
  res.json(
    paginate({
      req,
      items: rows.map((o) => orderListResource(o, { latestTracking: latest.get(String(o._id)) ?? null })),
      page,
      perPage,
      total,
    })
  );
});

export const show = asyncHandler(async (req, res) => {
  const { numericId } = req.order;
  const [data, newer, older] = await Promise.all([
    buildOrderResource(req.order._id, req.user),
    Order.findOne({ numericId: { $gt: numericId } }).sort({ numericId: 1 }).select('numericId').lean(),
    Order.findOne({ numericId: { $lt: numericId } }).sort({ numericId: -1 }).select('numericId').lean(),
  ]);

  // The app uses these for the Newer / Older buttons.
  res.json({ data, meta: { newer_id: newer?.numericId ?? null, older_id: older?.numericId ?? null } });
});

/* ------------------------------------ actions ------------------------------------ */

export const updateStatus = asyncHandler(async (req, res) => {
  const { order, user } = req;
  const { status, note } = req.body;
  const isCancel = status === 'cancelled';

  // Required only when this request actually cancels the order.
  if (isCancel && order.status !== 'cancelled' && !req.body.cancel_reason) {
    throw fieldError('cancel_reason', 'The cancel reason field is required.');
  }
  const cancelReason = isCancel ? String(req.body.cancel_reason ?? order.cancelReason ?? '').trim() : null;

  if (order.status !== status) {
    order.cancelReason = cancelReason || null;

    // Direct deliveries have no courier sync, so flag the payout here (never downgrade a paid one).
    if (order.deliveryMethod === 'direct' && ['delivered', 'returned', 'cancelled'].includes(status) && order.courierPayoutStatus !== 'paid') {
      order.courierPayoutStatus = 'unpaid';
    }

    await moveTo(order, status, user);
    await log(order, status, isCancel ? `Cancelled via mobile app: ${cancelReason}` : note ?? 'Status updated via mobile app', user);
  }
  await respond(res, order, user);
});

export const updatePaymentStatus = asyncHandler(async (req, res) => {
  req.order.paymentStatus = req.body.status;
  await req.order.save();
  await respond(res, req.order, req.user);
});

export const updateTracking = asyncHandler(async (req, res) => {
  const { order, user } = req;
  order.trackingNumber = req.body.tracking_number ?? null;
  order.trackingUrl = req.body.tracking_url ?? null;
  await order.save();

  // Auto-advance to "shipped" the first time a tracking number is added.
  if (req.body.tracking_number && !['shipped', 'delivered', 'cancelled'].includes(order.status)) {
    await moveTo(order, 'shipped', user);
    await log(order, 'shipped', 'Marked as shipped after tracking number added via mobile app', user);
  }
  await respond(res, order, user);
});

export const updateCustomer = asyncHandler(async (req, res) => {
  const b = req.body;
  Object.assign(req.order, {
    customerName: b.name.trim(),
    customerEmail: b.email || null,
    customerPhone: b.phone ? normalizeBdPhone(b.phone) ?? b.phone : null,
    shippingAddress: b.address,
    city: b.city || null,
    postalCode: b.postal || null,
  });
  await req.order.save();
  await respond(res, req.order, req.user);
});

export const updateDeliveryNote = asyncHandler(async (req, res) => {
  const note = String(req.body.note ?? '').trim();
  req.order.notes = note !== '' ? note : null;
  await req.order.save();
  await respond(res, req.order, req.user);
});

export const updateTrafficSource = asyncHandler(async (req, res) => {
  const { order, user } = req;
  const next = req.body.source;

  if (order.trafficSource !== next) {
    const old = sourceLabel(order.trafficSource);
    order.trafficSource = next;
    await order.save();
    await log(order, order.status, `Order source changed via mobile app: ${old} → ${sourceLabel(next)}`, user);
  }
  await respond(res, order, user);
});

export const addNote = asyncHandler(async (req, res) => {
  // The route only needs orders.notes (view); writing needs orders.edit, like the web admin.
  if (!req.user.can('orders.edit')) throw ApiError.forbidden();

  const note = await OrderNote.create({ order: req.order._id, user: req.user._id, body: req.body.body.trim() });
  notifyNoteAdded(note).catch((err) => console.warn('Order note notification skipped:', err.message));
  await respond(res, req.order, req.user);
});

export const schedule = asyncHandler(async (req, res) => {
  const { order, user } = req;
  const shipAfter = parseDhakaDate(req.body.ship_after);

  if (!shipAfter) throw fieldError('ship_after', 'The ship after field must be a valid date.');
  if (shipAfter <= new Date()) throw new ApiError(422, 'Ship date must be in the future.');

  order.shipAfter = shipAfter;
  await moveTo(order, 'scheduled', user);
  await log(order, 'scheduled', `Scheduled to ship on ${formatDhaka(shipAfter)}${req.body.note ? ` — ${req.body.note}` : ''}`, user);
  await respond(res, order, user);
});

export const releaseSchedule = asyncHandler(async (req, res) => {
  const { order, user } = req;
  if (order.status !== 'scheduled') throw new ApiError(422, 'Order is not currently scheduled.');

  order.shipAfter = null;
  await moveTo(order, 'pending', user);
  await log(order, 'pending', 'Released from schedule manually via mobile app', user);
  await respond(res, order, user);
});

export const hold = asyncHandler(async (req, res) => {
  const { order, user } = req;
  if (order.status === 'on_hold') throw new ApiError(422, 'Order is already on hold.');

  order.previousStatus = order.status;
  order.holdReason = req.body.reason;
  await moveTo(order, 'on_hold', user);
  await log(order, 'on_hold', `Put on hold: ${req.body.reason}`, user);
  await respond(res, order, user);
});

export const releaseHold = asyncHandler(async (req, res) => {
  const { order, user } = req;
  if (order.status !== 'on_hold') throw new ApiError(422, 'Order is not currently on hold.');

  const restoreTo = order.previousStatus || 'pending';
  order.previousStatus = null;
  order.holdReason = null;
  await moveTo(order, restoreTo, user); // restoring to "processing" counts as the first confirmation
  await log(order, restoreTo, `Released from hold, restored to ${restoreTo}`, user);
  await respond(res, order, user);
});
