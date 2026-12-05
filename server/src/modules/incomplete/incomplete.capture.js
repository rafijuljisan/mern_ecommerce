import { normalizeBdPhone } from '../../utils/bdPhone.js';
import { saveIncomplete, snapshotFromQuote } from '../../services/incompleteOrders.js';
import { quoteCart } from '../cart/cart.service.js';
import { autosaveSchema } from './incomplete.schema.js';

/** navigator.sendBeacon() sends text/plain (a JSON string) as often as application/json. */
export function readBeaconBody(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return {};
}

export const requestContext = (req) => ({ ip: req.ip, userAgent: req.get('user-agent'), referer: req.get('referer') });

/**
 * Builds the lead from a checkout-like request body. The cart is re-priced here, so a beacon
 * can never spoof items or prices (Laravel read the cart from the session for the same reason).
 * Never throws and saves nothing until the phone is valid.
 */
export async function captureLead(body, ctx, failedReason = null) {
  try {
    const parsed = autosaveSchema.safeParse(body ?? {});
    if (!parsed.success || !normalizeBdPhone(parsed.data.phone)) return null;
    const d = parsed.data;

    let quote = null;
    if (d.items.length) {
      try {
        quote = await quoteCart({ items: d.items, zoneId: d.zoneId ?? null, weightKg: 1, couponCode: d.couponCode ?? '' });
      } catch {
        quote = null; // a bad zone/cart must not stop the contact details from being saved
      }
    }
    const hasLines = Boolean(quote && quote.lines.some((l) => l.status === 'ok'));

    return await saveIncomplete({
      source: d.source,
      landingSlug: d.landingSlug ?? null,
      failedReason,
      ctx: { ...ctx, attribution: d.attribution, tracking: d.tracking },
      data: {
        name: d.name,
        phone: d.phone,
        email: d.email,
        address: d.address,
        city: d.city,
        postalCode: d.postalCode,
        zoneId: hasLines ? quote.shipping.zone?.id : d.zoneId,
        cartSnapshot: hasLines ? snapshotFromQuote(quote) : undefined,
        subtotal: hasLines ? quote.summary.subtotal : undefined,
        shippingCost: hasLines ? quote.summary.shipping : undefined,
        total: hasLines ? quote.summary.total : undefined,
      },
    });
  } catch (err) {
    console.warn('Lead capture skipped:', err.message);
    return null;
  }
}