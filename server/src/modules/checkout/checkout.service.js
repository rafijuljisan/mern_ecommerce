import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { Order } from '../../models/Order.js';
import { OrderStatusHistory } from '../../models/OrderStatusHistory.js';
import { Product } from '../../models/Product.js';
import { ShippingZone } from '../../models/ShippingZone.js';
import { ApiError } from '../../utils/ApiError.js';
import { signOrderToken, verifyOrderToken } from '../../utils/orderToken.js';
import { resolveCustomer } from '../../services/customerResolver.js';
import { evaluate as evaluateFraud, validateAddress, validateName } from '../../services/fraudGuard.js';
import { imageUrls } from '../../services/imageService.js';
import { quoteCart } from '../cart/cart.service.js';
import { statusLabel } from '../../config/orderStatus.js';
import { notifyAdmins } from '../../services/adminNotifications.js';
import { queueHistoryCheck } from '../../services/steadfast.js';
import { fromPayload } from '../../services/trafficSource.js';

const text = (v, max) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);

function sanitizeTracking(raw) {
  const t = raw && typeof raw === 'object' ? raw : {};
  return {
    fbc: text(t.fbc, 255),
    fbp: text(t.fbp, 255),
    ttclid: text(t.ttclid, 255),
    ttp: text(t.ttp, 255),
    landingUrl: text(t.landingUrl, 1000),
  };
}

/** Customer-facing order summary (success page). */
export function presentOrderSummary(o) {
  return {
    id: String(o._id),
    orderNumber: o.orderNumber,
    status: o.status,
    statusLabel: statusLabel(o.status),
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    customer: {
      name: o.customerName,
      email: o.customerEmail ?? null,
      phone: o.customerPhone ?? null,
      address: o.shippingAddress ?? null,
      city: o.city ?? null,
      postalCode: o.postalCode ?? null,
    },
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
    notes: o.notes ?? null,
    trackingNumber: o.trackingNumber ?? null,
    trackingUrl: o.trackingUrl ?? null,
    createdAt: o.createdAt,
  };
}

/**
 * Places a storefront order. Order of checks mirrors Laravel's Checkout::placeOrder():
 * (honeypot + rate limit happen before this) -> name/address sanity -> re-price the cart
 * -> resolve the customer account -> save -> flag-only fraud checks.
 *
 * ctx: { fields, ip, userAgent, referer, user }
 */
export async function placeOrder(input, ctx) {
  const { fields, user } = ctx;

  // 1) Gibberish name / address (blocking, like Laravel's "Layer 1")
  const nameError = validateName(input.name);
  if (nameError) throw new ApiError(422, nameError, [{ field: 'name', message: nameError }]);

  if (fields.address.visible && input.address) {
    const addressError = validateAddress(input.address);
    if (addressError) throw new ApiError(422, addressError, [{ field: 'address', message: addressError }]);
  }

  // 2) Re-price everything from the database; never trust the browser
  const quote = await quoteCart({
    items: input.items,
    zoneId: input.zoneId,
    weightKg: input.weightKg ?? 1,
    couponCode: input.couponCode ?? '',
  });

  if (!quote.canCheckout) {
    throw new ApiError(409, 'Some items in your cart changed. Please review your cart.', undefined, { code: 'CART_CHANGED', quote });
  }

  if (fields.zone.visible && fields.zone.required && !quote.shipping.zone) {
    throw new ApiError(422, 'Please choose a shipping zone', [{ field: 'zoneId', message: 'Shipping zone is required' }]);
  }

  if (quote.coupon && !quote.coupon.valid) {
    throw new ApiError(422, quote.coupon.error, [{ field: 'couponCode', message: quote.coupon.error }]);
  }

  if (input.expectedTotal != null && Math.abs(input.expectedTotal - quote.summary.total) > 0.01) {
    throw new ApiError(409, 'The total changed since you last viewed your cart.', undefined, { code: 'PRICE_CHANGED', quote });
  }

  // 3) Customer account: logged-in user, or match / create one from the guest details
  let userId;
  if (user) {
    userId = user._id;
  } else {
    const resolution = await resolveCustomer({
      name: input.name,
      email: input.email ?? null,
      phone: input.phone ?? null,
      choice: input.customerChoice ?? null,
    });

    if (resolution.status === 'conflict') {
      throw new ApiError(409, 'We found accounts that match your phone and your email.', undefined, {
        code: 'CUSTOMER_CONFLICT',
        maskedEmail: resolution.maskedEmail,
      });
    }
    userId = resolution.user._id;
  }

  // 4) Save the order and its first history line together
  const tracking = sanitizeTracking(input.tracking);
  const userAgent = ctx.userAgent ? String(ctx.userAgent).slice(0, 255) : null;

  const doc = {
    user: userId,
    fbEventId: crypto.randomUUID(),
    fbc: tracking.fbc,
    fbp: tracking.fbp,
    ttclid: tracking.ttclid,
    ttp: tracking.ttp,
    landingUrl: tracking.landingUrl ?? text(ctx.referer, 1000),
    customerName: input.name,
    customerEmail: input.email ?? null,
    customerPhone: input.phone ?? null,
    shippingAddress: input.address ?? null,
    city: input.city ?? null,
    postalCode: input.postalCode ?? null,
    notes: input.notes ?? null,
    shippingZone: quote.shipping.zone?.id ?? null,
    weightKg: quote.shipping.weightKg,
    items: quote.lines.map((l) => ({
      product: l.productId,
      variantId: l.variantId,
      productName: l.name,
      variantName: l.variantName,
      quantity: l.quantity,
      unitPrice: l.unitPrice,
      subtotal: l.lineTotal,
    })),
    subtotal: quote.summary.subtotal,
    shippingCost: quote.summary.shipping,
    discount: quote.summary.discount,
    couponCode: quote.coupon?.valid ? quote.coupon.code : null,
    total: quote.summary.total,
    paymentMethod: input.paymentMethod,
    status: 'pending',
    // Same as the Laravel store: only cash on delivery starts unpaid.
    paymentStatus: input.paymentMethod === 'cod' ? 'unpaid' : 'paid',
    salesChannel: 'online_store',
    ipAddress: ctx.ip ?? null,
    userAgent,
    ...fromPayload({ attribution: input.attribution, tracking }, ctx.userAgent ?? ''),
  };

  let order;
  for (let attempt = 0; attempt < 3 && !order; attempt += 1) {
    try {
      // eslint-disable-next-line no-await-in-loop
      order = await mongoose.connection.transaction(async (session) => {
        const [created] = await Order.create([{ ...doc }], { session }); // a fresh order number each attempt
        await OrderStatusHistory.create(
          [{ order: created._id, status: 'pending', note: 'Order placed by customer' }],
          { session }
        );
        return created;
      });
    } catch (err) {
      const duplicateNumber = err?.code === 11000 && err?.keyPattern?.orderNumber;
      if (!duplicateNumber || attempt === 2) throw err;
    }
  }

  // 5) Flag-only fraud checks. They can never undo or block the order.
  try {
    const guard = await evaluateFraud({
      phone: order.customerPhone ?? '',
      address: order.shippingAddress ?? '',
      ip: ctx.ip ?? '',
      excludeOrderId: order._id,
    });
    if (guard.flagged) {
      await Order.updateOne({ _id: order._id }, { $set: { isFlagged: true, flagReasons: guard.reasons } });
    }
  } catch (err) {
    console.warn('Order fraud guard skipped:', err.message);
  }

  // Display-only Steadfast delivery history (fire-and-forget, never throws).
  queueHistoryCheck(order._id);

  // Bell + push for every admin. Never affects the order.
  notifyAdmins('new_order', { order }).catch((err) => console.warn('New order notification skipped:', err.message));

  return {
    order: {
      id: String(order._id),
      orderNumber: order.orderNumber,
      total: order.total,
      status: order.status,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
    },
    accessToken: signOrderToken(order._id),
  };
}

/** Success-page data. Allowed for: a valid order token, the customer who owns it, or staff who can view orders. */
/**
 * Success-page extras on top of presentOrderSummary(): each line's CURRENT photo and product link,
 * the delivery zone, the applied coupon and the categories bought from (for "more from ..." ideas).
 * Best effort: if anything here fails the page still gets the plain summary.
 */
async function enrichOrderSummary(summary, order) {
  const extras = { couponCode: order.couponCode ?? null, zone: null, itemCount: summary.items.reduce((sum, i) => sum + i.quantity, 0), categories: [] };

  try {
    const productIds = [...new Set((order.items ?? []).map((i) => i.product).filter(Boolean).map(String))];

    const [products, zone] = await Promise.all([
      productIds.length
        ? Product.find({ _id: { $in: productIds } })
            .select('slug isActive status images variants._id variants.imageFile category')
            .populate({ path: 'category', select: 'name slug' })
            .lean()
        : [],
      order.shippingZone ? ShippingZone.findById(order.shippingZone).select('name').lean() : null,
    ]);

    const byId = new Map(products.map((p) => [String(p._id), p]));
    extras.zone = zone?.name ?? null;

    const imageFor = (product, variantId) => {
      const variant = variantId ? product.variants?.find((v) => String(v._id) === String(variantId)) : null;
      const images = [...(product.images ?? [])].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
      const file = variant?.imageFile || (images.find((i) => i.isPrimary) ?? images[0])?.file;
      return file ? (imageUrls(file)?.thumb ?? null) : null;
    };

    const items = summary.items.map((item, index) => {
      const source = order.items[index];
      const product = source?.product ? byId.get(String(source.product)) : null;
      if (!product) return { ...item, slug: null, image: null };

      // Only link to products a customer can still open.
      const live = product.isActive && product.status === 'published';
      return { ...item, slug: live ? product.slug : null, image: imageFor(product, source.variantId) };
    });

    const seen = new Set();
    for (const product of products) {
      const category = product.category;
      if (category?.slug && !seen.has(category.slug) && seen.size < 3) {
        seen.add(category.slug);
        extras.categories.push({ name: category.name, slug: category.slug });
      }
    }

    return { ...summary, ...extras, items };
  } catch (err) {
    console.warn('Order success enrichment skipped:', err.message);
    return { ...summary, ...extras, items: summary.items.map((item) => ({ ...item, slug: null, image: null })) };
  }
}

export async function getOrderForSuccess(id, { token, user }) {
  if (!mongoose.isValidObjectId(id)) throw ApiError.notFound('Order not found');

  const order = await Order.findById(id).lean();
  const allowed =
    verifyOrderToken(token) === String(id) ||
    (user && order && order.user && String(order.user) === String(user._id)) ||
    (user && user.can('orders.view'));

  // The same 404 for "missing" and "not yours" so order ids cannot be probed.
  if (!order || !allowed) throw ApiError.notFound('Order not found');

  return enrichOrderSummary(presentOrderSummary(order), order);
}

export async function checkoutOptions(fields) {
  const zones = await ShippingZone.find({ isActive: true })
    .sort({ sortOrder: 1, name: 1 })
    .select('name baseCharge perKgCharge freeAbove')
    .lean();

  return {
    fields,
    zones: zones.map((z) => ({ id: String(z._id), name: z.name, baseCharge: z.baseCharge, perKgCharge: z.perKgCharge, freeAbove: z.freeAbove })),
    defaultZoneId: zones[0] ? String(zones[0]._id) : null,
    termsRequired: true,
    currency: 'BDT',
  };
}

