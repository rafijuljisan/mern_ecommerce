import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { FbCapiEvent } from '../models/FbCapiEvent.js';
import { Product } from '../models/Product.js';
import { User } from '../models/User.js';
import { cacheHas, cacheSet } from '../utils/memoryCache.js';
import { hash, hashText, LIFECYCLE_EVENTS, lifecycleEventNames, sendConversion } from './conversions.js';

/**
 * Port of AnalyticsService (Purchase) and OrderLifecycleTracker.
 *
 * ASSUMPTION: content_ids use Product.numericId (the Laravel product id) so they keep matching the
 * existing Meta catalog and the old events. If your React storefront pixel sends the Mongo _id
 * instead, change `contentIdOf` below (the only place that decides it).
 */
const contentIdOf = (product) => product.numericId ?? String(product._id);

/** Map(productId string -> content id) for the products used by an order. */
async function contentIdMap(order) {
  const ids = [...new Set((order.items ?? []).map((i) => i.product).filter(Boolean).map(String))];
  if (!ids.length) return new Map();
  const rows = await Product.find({ _id: { $in: ids } }).select('numericId').lean();
  return new Map(rows.map((p) => [String(p._id), contentIdOf(p)]));
}

const SKIP_TITLES = new Set(['md', 'mst', 'mr', 'mrs', 'ms', 'dr']);

/** "Md. Rafiul Islam" => ['Rafiul', 'Islam']: drops honorifics, first word first name, last word last name. */
function splitName(name) {
  const tokens = String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .filter((token) => !SKIP_TITLES.has(token.toLowerCase().replace(/\.+$/, '')));
  if (!tokens.length) return [null, null];
  return [tokens[0], tokens.length > 1 ? tokens.at(-1) : null];
}

/**
 * A stable per-customer id matches far better than a per-order id. Legacy (Laravel) ids are used
 * where they exist, so external_id hashes stay identical to the ones Meta already knows.
 */
async function externalIdOf(order) {
  if (order.user) {
    const userId = order.user._id ?? order.user;
    const user = await User.findById(userId).select('numericId').lean();
    return user?.numericId ?? String(userId);
  }
  return order.numericId ?? String(order._id);
}

/** Hashed matching fields built from an order (shared by Purchase and lifecycle events). */
export async function orderExtraUserData(order) {
  const [first, last] = splitName(order.customerName);
  return {
    fn: [hashText(first)],
    ln: [hashText(last)],
    ct: [hashText(order.city)],
    // 'zp' intentionally omitted: postal_code holds the thana name, not a zip code.
    country: [hash('bd')],
    external_id: [hash(String(await externalIdOf(order)))],
  };
}

/** The customer's own session data captured when the order was placed (never the admin's). */
const customerContext = (order) => ({
  ip: order.ipAddress,
  userAgent: order.userAgent,
  fbc: order.fbc,
  fbp: order.fbp,
  ttclid: order.ttclid,
  ttp: order.ttp,
});

async function purchaseCustomData(order) {
  const ids = await contentIdMap(order);
  const lines = (order.items ?? []).filter((i) => i.product && ids.has(String(i.product)));

  return {
    value: Number(order.total),
    currency: 'BDT',
    content_ids: lines.map((i) => ids.get(String(i.product))),
    content_type: 'product',
    contents: lines.map((i) => ({ id: ids.get(String(i.product)), quantity: Number(i.quantity), item_price: Number(i.unitPrice) })),
    num_items: (order.items ?? []).reduce((sum, i) => sum + Number(i.quantity), 0),
    order_id: order.orderNumber ?? String(order.numericId),
  };
}

const SIX_DAYS_MS = 6 * 86_400_000;

/**
 * Fires the Purchase event to Meta (and TikTok). Always a MANUAL staff action (or an incomplete
 * order confirmed by phone), so fake orders never pollute ad optimisation.
 * `force` re-sends even if already confirmed; the original fbEventId is kept so Meta still dedupes.
 * Needs a Mongoose order document (not lean). Throws when nothing could be sent.
 */
export async function trackPurchase(order, { force = false, confirmedBy = null } = {}) {
  if (!force && order.fbPurchaseSentAt) return;
  if (!order.fbEventId) order.fbEventId = crypto.randomUUID();

  const recent = order.createdAt && Date.now() - new Date(order.createdAt).getTime() < SIX_DAYS_MS;

  const queued = await sendConversion({
    eventName: 'Purchase',
    eventId: order.fbEventId,
    customData: await purchaseCustomData(order),
    email: order.customerEmail,
    phone: order.customerPhone,
    orderId: order._id,
    extraUserData: await orderExtraUserData(order),
    context: {
      ...customerContext(order),
      eventSourceUrl: order.landingUrl,
      // Use the real order time while Meta still accepts it (7-day limit).
      eventTime: recent ? Math.floor(new Date(order.createdAt).getTime() / 1000) : null,
    },
  });

  if (!queued) {
    throw new Error('Purchase event was not sent: Meta pixel ID, Cloudflare worker URL or the pixel-enabled setting is missing in Admin → Settings.');
  }

  order.fbPurchaseSentAt = new Date();
  order.purchaseConfirmedBy = confirmedBy;
  await order.save();

  // Server-only custom event, sent once per order (a Purchase resend will not repeat it).
  try {
    await trackLifecycle(order, LIFECYCLE_EVENTS.CONFIRMED);
  } catch (err) {
    console.warn('OrderConfirmed event skipped:', String(order._id), err.message);
  }
}

/** OrderShipped on order 123 => order-123-shipped (same ids as Laravel, so history stays deduped). */
export const lifecycleEventId = (order, eventName) =>
  `order-${order.numericId ?? order._id}-${eventName.slice('Order'.length).toLowerCase()}`;

/** Server-only custom order event, sent once per order. Returns true when it was scheduled. */
export async function trackLifecycle(order, eventName) {
  if (!lifecycleEventNames().includes(eventName)) return false;

  const eventId = lifecycleEventId(order, eventName);

  // Guard against two simultaneous webhook retries, then the durable check.
  const guardKey = `lifecycle_event:${eventId}`;
  if (cacheHas(guardKey)) return false;
  cacheSet(guardKey, true, 5 * 60_000);

  if (await FbCapiEvent.exists({ eventId })) return false;

  const ids = await contentIdMap(order);

  return sendConversion({
    eventName,
    eventId,
    customData: {
      value: Number(order.total),
      currency: 'BDT',
      content_ids: [...ids.values()],
      content_type: 'product',
      num_items: (order.items ?? []).reduce((sum, i) => sum + Number(i.quantity), 0),
      order_id: order.orderNumber ?? String(order.numericId),
      order_status: order.status,
    },
    email: order.customerEmail,
    phone: order.customerPhone,
    orderId: order._id,
    extraUserData: await orderExtraUserData(order),
    context: { ...customerContext(order), eventSourceUrl: order.landingUrl || `${env.storefrontUrl}/` },
  });
}