import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { env } from '../../config/env.js';
import { Order } from '../../models/Order.js';
import { OrderStatusHistory } from '../../models/OrderStatusHistory.js';
import { IncompleteOrder } from '../../models/IncompleteOrder.js';
import { Product } from '../../models/Product.js';
import { ShippingZone } from '../../models/ShippingZone.js';
import { ApiError } from '../../utils/ApiError.js';
import { escapeRegex } from '../../utils/escapeRegex.js';
import { round2 } from '../../utils/money.js';
import { PAYMENT_METHODS } from '../../config/orderStatus.js';
import { resolveCustomer } from '../../services/customerResolver.js';
import { evaluate as evaluateFraud } from '../../services/fraudGuard.js';
import { imageUrls } from '../../services/imageService.js';
import { markRecovered, TRAFFIC_FIELDS } from '../../services/incompleteOrders.js';
import { forManual, MANUAL_SOURCES, sourceLabel } from '../../services/trafficSource.js';
import { effectivePrice } from '../products/pricing.js';
import { calculateShippingCharge } from '../shipping/shipping.calc.js';
import { trackPurchase } from '../../services/analytics.js';
import { notifyAdmins } from '../../services/adminNotifications.js';
import { queueHistoryCheck } from '../../services/steadfast.js';
import { getDetail } from './orders.service.js';

export const PAYMENT_LABELS = { cod: 'Cash on Delivery', bkash: 'bKash', nagad: 'Nagad', card: 'Card' };

/** Subtotal / total from admin-entered lines (prices are typed by staff, not looked up). */
export function computeTotals(items, shippingCost, discount = 0) {
  const subtotal = round2(items.reduce((sum, i) => sum + i.price * i.quantity, 0));
  const shipping = round2(shippingCost);
  const disc = round2(discount ?? 0);
  return { subtotal, shipping, discount: disc, total: Math.max(0, round2(subtotal + shipping - disc)) };
}

/** Attribution of an incomplete order is kept when staff convert it (port of TrafficSource::fromIncomplete). */
export function trafficFromIncomplete(io) {
  const source = io.trafficSource || (io.ttclid ? 'tiktok_ads' : io.fbc ? 'facebook_ads' : 'direct');
  return { ...Object.fromEntries(TRAFFIC_FIELDS.map((f) => [f, io[f] ?? null])), trafficSource: source };
}

/** Old rows have no landing url; never fall back to the admin panel URL. */
const fallbackUrl = (io) => (io.landingSlug ? `${env.storefrontUrl}/${io.landingSlug}` : `${env.storefrontUrl}/checkout`);

/** Pure: the order document for an admin-created order. */
export function buildAdminOrderDoc({ data, items, totals, userId, io }) {
  const cod = data.paymentMethod === 'cod';
  return {
    user: userId,
    fbEventId: crypto.randomUUID(),
    // Attribution comes from the CUSTOMER's session (incomplete order only). Manual orders
    // have none and must never use the admin's session.
    fbc: io?.fbc ?? null,
    fbp: io?.fbp ?? null,
    ttclid: io?.ttclid ?? null,
    ttp: io?.ttp ?? null,
    landingUrl: io ? io.landingUrl || fallbackUrl(io) : `${env.storefrontUrl}/`,
    customerName: data.name.trim(),
    customerEmail: data.email ?? null,
    customerPhone: data.phone,
    shippingAddress: data.address,
    city: data.city ?? null,
    postalCode: data.postal ?? null,
    notes: data.notes ?? null,
    shippingZone: data.zoneId ?? null,
    weightKg: 1,
    items: items.map((i) => ({
      product: i.product,
      variantId: i.variantId,
      productName: i.name,
      variantName: i.variant,
      quantity: i.quantity,
      unitPrice: i.price,
      subtotal: round2(i.price * i.quantity),
    })),
    subtotal: totals.subtotal,
    shippingCost: totals.shipping,
    discount: totals.discount,
    total: totals.total,
    paymentMethod: data.paymentMethod,
    paymentStatus: cod ? 'unpaid' : 'paid',
    status: 'pending',
    salesChannel: io ? 'online_store' : 'manual',
    // Manual orders: null on purpose, so the admin's IP never counts toward the "too many orders from this IP" flag.
    ipAddress: io?.ipAddress ?? null,
    userAgent: io?.userAgent ? String(io.userAgent).slice(0, 255) : null,
    ...(io ? trafficFromIncomplete(io) : forManual(data.trafficSource)),
  };
}

/** Looks the products up so a typed line keeps its product link and free-shipping flag. */
export async function normalizeItems(items) {
  const ids = [...new Set(items.map((i) => i.productId).filter(Boolean).map(String))];
  const products = ids.length ? await Product.find({ _id: { $in: ids } }).select('name isFreeShipping variants._id').lean() : [];
  const byId = new Map(products.map((p) => [String(p._id), p]));

  return items.map((i) => {
    const product = i.productId ? byId.get(String(i.productId)) : null;
    const variantOk = Boolean(product && i.variantId && product.variants?.some((v) => String(v._id) === String(i.variantId)));
    return {
      product: product?._id ?? null,
      variantId: variantOk ? i.variantId : null,
      name: (i.name ?? '').trim() || product?.name || 'Unknown product',
      variant: i.variant ?? null,
      price: round2(i.price),
      quantity: i.quantity,
      isFreeShipping: Boolean(product?.isFreeShipping),
    };
  });
}

async function resolveUserId(data) {
  try {
    const result = await resolveCustomer({ name: data.name, email: data.email ?? null, phone: data.phone, choice: null });
    // Staff cannot answer the "which account?" question, and the buyer is unknown: leave the order unlinked.
    return result.status === 'resolved' ? result.user._id : null;
  } catch (err) {
    console.warn('Customer resolve skipped (admin order):', err.message);
    return null;
  }
}

/**
 * Creates an order on behalf of a customer: either confirming an incomplete order by phone
 * (incompleteId given) or typing one in by hand (null). The incomplete order is claimed
 * atomically inside the transaction, so a double tap or a second device can never create two orders.
 */
export async function createAdminOrder(data, incompleteId, admin) {
  const items = await normalizeItems(data.items);
  const totals = computeTotals(items, data.shippingCost, data.discount);
  const userId = await resolveUserId(data);

  let created;
  for (let attempt = 0; attempt < 3 && !created; attempt += 1) {
    try {
      // eslint-disable-next-line no-await-in-loop
      created = await mongoose.connection.transaction(async (session) => {
        let io = null;

        if (incompleteId) {
          io = await IncompleteOrder.findOneAndUpdate(
            { _id: incompleteId, status: { $ne: 'recovered' } },
            { $set: { status: 'recovered' } },
            { new: false, session }
          );
          if (!io) {
            const exists = await IncompleteOrder.exists({ _id: incompleteId }).session(session);
            throw exists
              ? ApiError.conflict('This incomplete order was already converted into an order.')
              : ApiError.notFound('Incomplete order not found');
          }
        }

        const [order] = await Order.create([buildAdminOrderDoc({ data, items, totals, userId, io })], { session });
        await OrderStatusHistory.create(
          [
            {
              order: order._id,
              status: 'pending',
              user: admin._id,
              note: io
                ? 'Confirmed by phone and created from incomplete order by admin'
                : 'Order created manually by admin',
            },
          ],
          { session }
        );
        return { order, io };
      });
    } catch (err) {
      const duplicateNumber = err?.code === 11000 && err?.keyPattern?.orderNumber;
      if (!duplicateNumber || attempt === 2) throw err;
    }
  }

  const { order, io } = created;
  const warnings = [];

  // Flag-only fraud checks (blacklist / duplicate / IP) never undo the order.
  const guard = await evaluateFraud({
    phone: order.customerPhone,
    address: order.shippingAddress ?? '',
    ip: io?.ipAddress ?? '',
    excludeOrderId: order._id,
  });
  if (guard.flagged) {
    await Order.updateOne({ _id: order._id }, { $set: { isFlagged: true, flagReasons: guard.reasons } });
  }
  // Display-only Steadfast delivery history for the new order (fire-and-forget, never throws).
  queueHistoryCheck(order._id);

  // Bell + push for the OTHER admins (the creator already knows). Never affects the order.
  notifyAdmins('new_order', { order, exceptUserId: admin._id }).catch((err) => console.warn('New order notification skipped:', err.message));

  // A manual order clears any abandoned-checkout record for the same phone.
  if (!io) await markRecovered(order.customerPhone).catch(() => {});

  let purchaseSent = false;
  if (io) {
    // Staff verified this order by phone, so the Purchase event is sent right away, except for
    // blacklisted phones: they must not pollute ad optimisation.
    if (guard.blacklisted) {
      warnings.push('Purchase event NOT sent: this phone number is blacklisted. Review the order, then use "Confirm Purchase" if it is genuine.');
    } else {
      try {
        await trackPurchase(await Order.findById(order._id), { force: false, confirmedBy: admin._id });
        purchaseSent = true;
      } catch (err) {
        console.error('Purchase event failed (incomplete confirm):', err.message);
        warnings.push('Order created, but the Purchase event failed to send. Check or resend it from the order.');
      }
    }
  } else if (guard.blacklisted) {
    warnings.push('This phone number is blacklisted, so the order was flagged for review.');
  }

  return {
    orderId: order._id,
    order: await getDetail(order._id),
    message: io
      ? `Order #${order.orderNumber} created from incomplete order.${purchaseSent ? ' Purchase event sent to Meta.' : ''}`
      : `Order #${order.orderNumber} created. To send the Purchase event to Meta, use "Confirm Purchase" on the order.`,
    warnings,
    purchaseSent,
  };
}

export async function orderFormOptions() {
  const zones = await ShippingZone.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }).lean();
  return {
    zones: zones.map((z) => ({ id: String(z._id), name: z.name, baseCharge: z.baseCharge, perKgCharge: z.perKgCharge, freeAbove: z.freeAbove ?? null })),
    defaultZoneId: zones[0] ? String(zones[0]._id) : null,
    paymentMethods: PAYMENT_METHODS.map((key) => ({ key, label: PAYMENT_LABELS[key] })),
    trafficSources: MANUAL_SOURCES.map((value) => ({ value, label: sourceLabel(value) })),
  };
}

/** Active product search for the "Add product" picker (max 30 results). */
export async function searchProducts(term = '') {
  const filter = { isActive: true, ...(term.trim() ? { name: new RegExp(escapeRegex(term.trim()), 'i') } : {}) };
  const products = await Product.find(filter).sort({ name: 1 }).limit(30).select('name flash discountPrice basePrice isFreeShipping images').lean();

  return products.map((p) => {
    const primary = [...(p.images ?? [])].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)).find((i) => i.isPrimary) ?? p.images?.[0];
    return {
      id: String(p._id),
      name: p.name,
      price: effectivePrice(p),
      isFreeShipping: Boolean(p.isFreeShipping),
      image: imageUrls(primary?.file)?.thumb ?? null,
    };
  });
}

/** Server-side shipping quote, so staff apps never duplicate the pricing rules. */
export async function quoteShipping(zoneId, items) {
  const zone = await ShippingZone.findById(zoneId).lean();
  if (!zone) return 0;

  const ids = [...new Set(items.map((i) => i.productId).filter(Boolean).map(String))];
  const products = ids.length ? await Product.find({ _id: { $in: ids } }).select('isFreeShipping').lean() : [];
  const free = new Map(products.map((p) => [String(p._id), Boolean(p.isFreeShipping)]));

  const forceFree = items.length > 0 && items.every((i) => i.productId && free.get(String(i.productId)));
  const subtotal = round2(items.reduce((sum, i) => sum + i.price * i.quantity, 0));
  return round2(calculateShippingCharge(zone, subtotal, 1.0, forceFree));
}

/**
 * Pre-fills the "Create order" form from an existing order (Laravel: Orders::reorderFrom()).
 * Nothing is saved. Non-variant items get today's price (prices may have changed); variant
 * items keep their old price. Products that are missing or inactive are skipped and reported.
 */
export async function reorderDraft(orderId) {
  const source = await Order.findById(orderId).lean();
  if (!source) throw ApiError.notFound('Order not found');

  const ids = (source.items ?? []).map((i) => i.product).filter(Boolean);
  const products = ids.length ? await Product.find({ _id: { $in: ids } }).lean() : [];
  const byId = new Map(products.map((p) => [String(p._id), p]));

  const items = [];
  const skipped = [];

  for (const item of source.items ?? []) {
    const product = item.product ? byId.get(String(item.product)) : null;
    if (item.product && (!product || !product.isActive)) {
      skipped.push(item.productName);
      continue;
    }
    items.push({
      productId: item.product ? String(item.product) : null,
      variantId: item.variantId ? String(item.variantId) : null,
      name: item.productName,
      variant: item.variantName ?? null,
      price: product && !item.variantName ? effectivePrice(product) : item.unitPrice,
      quantity: Math.max(1, item.quantity),
      isFreeShipping: Boolean(product?.isFreeShipping),
    });
  }

  if (!items.length) {
    throw new ApiError(422, 'None of the products in this order are available any more, so it cannot be duplicated.');
  }

  const zoneId = source.shippingZone ? String(source.shippingZone) : null;
  const draft = {
    name: source.customerName,
    phone: source.customerPhone ?? '',
    email: source.customerEmail ?? '',
    address: source.shippingAddress ?? '',
    city: source.city ?? '',
    postal: source.postalCode ?? '',
    notes: `Reorder of #${source.orderNumber}`,
    zoneId,
    paymentMethod: PAYMENT_METHODS.includes(source.paymentMethod) ? source.paymentMethod : 'cod',
    trafficSource: 'messenger',
    items,
    shippingCost: zoneId ? await quoteShipping(zoneId, items) : source.shippingCost,
    discount: 0,
  };

  return { draft, warnings: skipped.length ? [`Not added (product missing or inactive): ${skipped.join(', ')}.`] : [] };
}
