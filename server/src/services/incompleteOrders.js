import { IncompleteOrder } from '../models/IncompleteOrder.js';
import { normalizeBdPhone } from '../utils/bdPhone.js';
import { fromPayload } from './trafficSource.js';

/** Saves that arrive this soon after an order was placed are stragglers and must not reopen the row. */
const RECOVERED_GRACE_MS = 10 * 60 * 1000;

export const TRAFFIC_FIELDS = [
  'trafficSource', 'utmSource', 'utmMedium', 'utmCampaign', 'utmTerm', 'utmContent', 'utmId',
  'fbclid', 'gclid', 'referrerHost', 'lastTouchSource', 'lastTouch',
];

/** Keep the old value when the new one is empty, so a save never wipes good data. */
const keep = (next, old) => (next === null || next === undefined || next === '' || (Array.isArray(next) && !next.length) ? old : next);
const text = (v, max) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);

async function persist(phone, source, data, failedReason, landingSlug, ctx) {
  const existing = await IncompleteOrder.findOne({ phone });

  let newCycle = false;
  if (existing && existing.status === 'recovered') {
    if (existing.updatedAt && existing.updatedAt.getTime() > Date.now() - RECOVERED_GRACE_MS) return existing;
    newCycle = true; // ordered before, now starting another order
  }

  // After a completed order the cart, totals and failure reason start from scratch;
  // contact details are still carried over.
  const cycle = newCycle ? null : existing;
  const tracking = ctx.tracking ?? {};
  const name = typeof data.name === 'string' ? data.name.trim() : '';

  const payload = {
    name: name || existing?.name || 'Unknown',
    email: keep(data.email, existing?.email),
    shippingAddress: keep(data.address, existing?.shippingAddress),
    city: keep(data.city, existing?.city),
    postalCode: keep(data.postalCode, existing?.postalCode),
    shippingZone: keep(data.zoneId, existing?.shippingZone),
    cartSnapshot: keep(data.cartSnapshot, cycle?.cartSnapshot ?? []),
    subtotal: keep(data.subtotal, cycle?.subtotal),
    shippingCost: keep(data.shippingCost, cycle?.shippingCost),
    total: keep(data.total, cycle?.total),
    source,
    landingSlug: landingSlug ?? existing?.landingSlug ?? null,
    status: 'pending',
    ipAddress: ctx.ip ?? null,
    userAgent: ctx.userAgent ? String(ctx.userAgent).slice(0, 255) : null,
    // Ad attribution is captured now: the customer's cookies are gone when staff confirm by phone.
    // A later save without a value never overwrites an existing one.
    fbc: text(tracking.fbc, 255) ?? existing?.fbc ?? null,
    fbp: text(tracking.fbp, 255) ?? existing?.fbp ?? null,
    ttclid: text(tracking.ttclid, 255) ?? existing?.ttclid ?? null,
    ttp: text(tracking.ttp, 255) ?? existing?.ttp ?? null,
    landingUrl: text(tracking.landingUrl, 500) ?? text(ctx.referer, 500) ?? existing?.landingUrl ?? null,
    lastActivityAt: new Date(),
    // Only a real failure overwrites a previously recorded reason.
    failedReason: failedReason ?? cycle?.failedReason ?? null,
    // Counts real placement attempts, not routine autosaves.
    attempts: cycle ? Math.max(1, cycle.attempts) + (failedReason !== null ? 1 : 0) : 1,
  };

  // A later autosave that only sees "direct" never erases a real source.
  let attribution = fromPayload({ attribution: ctx.attribution, tracking }, ctx.userAgent ?? '');
  if (cycle?.trafficSource && attribution.trafficSource === 'direct') {
    attribution = Object.fromEntries(TRAFFIC_FIELDS.map((f) => [f, cycle[f] ?? null]));
  }
  Object.assign(payload, attribution);

  if (newCycle) {
    payload.callStatus = 'not_called';
    payload.callStatusUpdatedAt = null;
    payload.callStatusUpdatedBy = null;
  }

  if (existing) {
    existing.set(payload);
    await existing.save();
    return existing;
  }
  return IncompleteOrder.create({ ...payload, phone });
}

/**
 * Saves/updates the abandoned-checkout lead for a phone number (one row per phone).
 * Nothing is saved until the phone is a complete valid Bangladeshi mobile number.
 * NEVER throws: lead capture must not break checkout.
 *
 * data: { name, phone, email, address, city, postalCode, zoneId, cartSnapshot, subtotal, shippingCost, total }
 * ctx:  { ip, userAgent, referer, tracking, attribution }
 */
export async function saveIncomplete({ source = 'checkout', data, failedReason = null, landingSlug = null, ctx = {} }) {
  const phone = normalizeBdPhone(data?.phone);
  if (!phone) return null;

  try {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        // eslint-disable-next-line no-await-in-loop
        return await persist(phone, source, data, failedReason, landingSlug, ctx);
      } catch (err) {
        if (err?.code === 11000 && attempt === 0) continue; // two saves for a new phone raced; the row exists now
        throw err;
      }
    }
    return null;
  } catch (err) {
    console.warn('Incomplete order capture failed:', err.message);
    return null;
  }
}

export async function markRecovered(phone) {
  const normalized = normalizeBdPhone(phone);
  if (!normalized) return;
  await IncompleteOrder.updateMany({ phone: normalized, status: { $ne: 'recovered' } }, { $set: { status: 'recovered' } });
}

/** Cart lines of a priced quote as the snapshot staff see when confirming the order by phone. */
export const snapshotFromQuote = (quote) =>
  quote.lines
    .filter((l) => l.status === 'ok')
    .map((l) => ({
      productId: l.productId,
      variantId: l.variantId,
      name: l.name,
      variant: l.variantName,
      price: l.unitPrice,
      quantity: l.quantity,
      isFreeShipping: l.isFreeShipping,
    }));