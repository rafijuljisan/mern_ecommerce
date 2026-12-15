import { FbCapiEvent } from '../models/FbCapiEvent.js';
import { sendConversion } from './conversions.js';

/** Storefront events that also get a server copy. Purchase is NOT here: it stays a manual admin action. */
const ALLOWED = new Set(['ViewContent', 'AddToCart', 'InitiateCheckout']);

const text = (value, max) => (typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : null);

const amount = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
};

const clean = (object) =>
  Object.fromEntries(
    Object.entries(object).filter(([, v]) => v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && v.length === 0))
  );

/**
 * Server copy of a browser pixel event. The visitor's own request is the customer here, so their
 * ip / user agent are used. Returns true when the event was stored and scheduled.
 */
export async function recordBrowserEvent({ body, ip, userAgent }) {
  const input = body && typeof body === 'object' ? body : {};

  if (!ALLOWED.has(input.name)) return false;

  const eventId = text(input.eventId, 64);
  if (!eventId || eventId.length < 8) return false;
  if (await FbCapiEvent.exists({ eventId })) return false; // a replay or a double send

  const contentIds = (Array.isArray(input.contentIds) ? input.contentIds : [])
    .map((id) => text(String(id ?? ''), 64))
    .filter(Boolean)
    .slice(0, 50);

  const url = text(input.url, 1000);

  return sendConversion({
    eventName: input.name,
    eventId,
    customData: clean({
      currency: 'BDT',
      value: amount(input.value),
      content_ids: contentIds,
      content_type: 'product',
      content_name: text(input.contentName, 255),
      num_items: amount(input.numItems),
    }),
    context: clean({
      ip,
      userAgent,
      fbc: text(input.fbc, 255),
      fbp: text(input.fbp, 255),
      ttp: text(input.ttp, 255),
      ttclid: text(input.ttclid, 255),
      eventSourceUrl: url && /^https?:\/\//i.test(url) ? url : null,
    }),
  });
}