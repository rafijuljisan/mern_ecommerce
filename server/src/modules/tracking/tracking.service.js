import { Order } from '../../models/Order.js';
import { OrderStatusHistory } from '../../models/OrderStatusHistory.js';
import { ApiError } from '../../utils/ApiError.js';
import { normalizeBdPhone } from '../../utils/bdPhone.js';
import { statusLabel } from '../../config/orderStatus.js';

/**
 * Heuristic from Laravel's OrderTracking: after stripping spaces, dashes and plus signs,
 * 10-14 digits and nothing else means a phone number. Order numbers always contain letters.
 */
export const looksLikePhone = (input) => /^[0-9]{10,14}$/.test(String(input).replace(/[\s\-+]/g, ''));

export function presentTrackingDetail(o, history = []) {
  return {
    orderNumber: o.orderNumber,
    createdAt: o.createdAt,
    status: o.status,
    statusLabel: statusLabel(o.status),
    paymentMethod: o.paymentMethod ?? null,
    paymentStatus: o.paymentStatus,
    customerName: o.customerName,
    address: o.shippingAddress ?? null,
    city: o.city ?? null,
    zone: o.shippingZone?.name ?? null,
    weightKg: o.weightKg ?? null,
    items: (o.items ?? []).map((i) => ({
      productName: i.productName,
      variantName: i.variantName ?? null,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      subtotal: i.subtotal,
    })),
    subtotal: o.subtotal,
    shippingCost: o.shippingCost,
    discount: o.discount ?? 0,
    total: o.total,
    courier: o.courier ?? null,
    trackingNumber: o.trackingNumber ?? null,
    trackingUrl: o.trackingUrl ?? null,
    // Newest first, like the Laravel page. Internal notes (hold / cancel reasons) are not shared.
    history: [...history]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((h) => ({ status: h.status, statusLabel: statusLabel(h.status), at: h.createdAt })),
  };
}

export const presentTrackingSummary = (o) => ({
  orderNumber: o.orderNumber,
  createdAt: o.createdAt,
  status: o.status,
  statusLabel: statusLabel(o.status),
  total: o.total,
  itemsCount: (o.items ?? []).reduce((sum, i) => sum + i.quantity, 0),
});

async function detail(order) {
  const history = await OrderStatusHistory.find({ order: order._id }).sort({ createdAt: 1 }).select('status createdAt').lean();
  return presentTrackingDetail(order, history);
}

/**
 * Find an order by order number or phone number (auto-detected).
 *  -> { type: 'order', order }   one result
 *  -> { type: 'list', orders }   several orders on that phone: look one up again by its order number
 */
export async function track(rawQuery) {
  const input = String(rawQuery).trim();

  if (looksLikePhone(input)) {
    const phone = normalizeBdPhone(input);
    const orders = phone
      ? await Order.find({ customerPhone: phone }).sort({ createdAt: -1 }).limit(20).populate('shippingZone', 'name').lean()
      : [];

    if (!orders.length) throw ApiError.notFound('No orders found with that phone number.');
    if (orders.length === 1) return { type: 'order', order: await detail(orders[0]) };
    return { type: 'list', orders: orders.map(presentTrackingSummary) };
  }

  const order = await Order.findOne({ orderNumber: input.toUpperCase() }).populate('shippingZone', 'name').lean();
  if (!order) throw ApiError.notFound('No order found. Please check your order number or phone number and try again.');
  return { type: 'order', order: await detail(order) };
}