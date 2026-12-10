import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { FbCapiEvent } from '../models/FbCapiEvent.js';
import { getBoolSetting, getSetting } from './settingsService.js';
import { JOBS } from '../config/jobs.js';
import { RetryLater, enqueue } from './jobQueue.js';

/**
 * Server-side Meta (Facebook) + TikTok Conversions API sender: port of FacebookConversionService,
 * TikTokConversionService and the two queue jobs.
 *
 * Every event is stored in fb_capi_events first (durable record), then delivered to the Cloudflare
 * worker by the job queue with retries (4 attempts: now, +10s, +30s, +90s). The queue is stored in
 * MongoDB, so a restart or crash never loses a pending event.
 */

/** Server-only custom order events (OrderLifecycleTracker). */
export const LIFECYCLE_EVENTS = {
  CONFIRMED: 'OrderConfirmed',
  BY_STATUS: { shipped: 'OrderShipped', delivered: 'OrderDelivered', returning: 'OrderReturning', returned: 'OrderReturned' },
};
export const lifecycleEventNames = () => [LIFECYCLE_EVENTS.CONFIRMED, ...Object.values(LIFECYCLE_EVENTS.BY_STATUS)];

/** Facebook-style event name => TikTok standard event name. */
const TIKTOK_EVENTS = {
  ViewContent: 'ViewContent',
  AddToCart: 'AddToCart',
  InitiateCheckout: 'InitiateCheckout',
  Purchase: 'CompletePayment',
  Contact: 'Contact',
};

/* -------------------------------- hashing helpers -------------------------------- */

const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');

export const hash = (value) => (value ? sha256(String(value).trim().toLowerCase()) : null);

/**
 * Hash for name / city fields: lowercase, spaces and punctuation removed, as Meta requires.
 * Letters and combining marks are kept, so Bengali text is not mangled.
 */
export function hashText(value) {
  if (value === null || value === undefined) return null;
  const clean = String(value).trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '');
  return clean === '' ? null : sha256(clean);
}

/** 01712345678 -> 8801712345678 (Meta expects the country code). */
function withCountryCode(phone) {
  let digits = String(phone ?? '').replace(/\D/g, '');
  if (digits.startsWith('0')) digits = `880${digits.slice(1)}`;
  else if (digits !== '' && !digits.startsWith('880')) digits = `880${digits}`;
  return digits;
}

/** fb.1.<click time in ms>.<fbclid>, the format of Meta's _fbc cookie. */
function fbcFromUrl(url) {
  if (!url) return null;
  try {
    const fbclid = new URL(url).searchParams.get('fbclid');
    return fbclid ? `fb.1.${Date.now()}.${fbclid}` : null;
  } catch {
    return null;
  }
}

const filled = (object) => Object.fromEntries(Object.entries(object).filter(([, v]) => v !== null && v !== undefined && v !== ''));

/** TikTok expects plain strings where Facebook accepts arrays: first non-empty scalar, else null. */
function scalar(value) {
  const isScalar = (v) => ['string', 'number', 'boolean'].includes(typeof v);
  const pick = Array.isArray(value) ? value.flat(Infinity).find((v) => isScalar(v) && v !== '') : value;
  if (!isScalar(pick)) return null;
  const text = String(pick);
  return text === '' ? null : text;
}

/* ------------------------------------ TikTok ------------------------------------ */

function tiktokProperties(customData) {
  const ids = [customData.content_ids ?? []].flat(Infinity).map(scalar).filter(Boolean);
  const quantity = scalar(customData.num_items);

  return filled({
    currency: scalar(customData.currency),
    value: Number.isFinite(Number(customData.value)) && customData.value !== null && customData.value !== undefined ? Number(customData.value) : null,
    content_type: scalar(customData.content_type),
    content_name: scalar(customData.content_name),
    order_id: scalar(customData.order_id),
    quantity: quantity !== null ? parseInt(quantity, 10) : null,
    contents: ids.length ? ids.map((id) => ({ content_id: id, content_type: 'product' })) : null,
  });
}

/** Never throws. Returns true when the event was stored and scheduled. */
async function sendTikTok({ eventName, eventId, customData, email, phone, orderId, extraUserData, context }) {
  try {
    const pixelId = String((await getSetting('tiktok_pixel_id')) ?? '').trim();
    const workerUrl = await getSetting('cf_worker_url');
    const enabled = await getBoolSetting('tiktok_pixel_enabled', true);
    if (pixelId === '' || !workerUrl || !enabled) return false;

    const ttEvent = TIKTOK_EVENTS[eventName] ?? (lifecycleEventNames().includes(eventName) ? eventName : null);
    if (ttEvent === null) return false; // no TikTok equivalent (e.g. view_cart)

    const url = context.eventSourceUrl ?? `${env.storefrontUrl}/`;
    const event = {
      event: ttEvent,
      event_time: context.eventTime ?? Math.floor(Date.now() / 1000),
      event_id: eventId,
      user: filled({
        ip: scalar(context.ip),
        user_agent: scalar(context.userAgent),
        ttclid: scalar(context.ttclid),
        ttp: scalar(context.ttp),
        email: hash(email),
        phone: phone ? hash(`+${withCountryCode(phone)}`) : null,
        external_id: scalar(extraUserData.external_id),
      }),
      page: { url: scalar(url) },
    };

    const properties = tiktokProperties(customData);
    if (Object.keys(properties).length) event.properties = properties;

    const payload = { platform: 'tiktok', pixel_id: pixelId, event };

    const testEventCode = await getSetting('tiktok_test_event_code');
    if (testEventCode) payload.test_event_code = testEventCode;

    // Token saved in Admin Settings. If empty, the worker falls back to its own TIKTOK_ACCESS_TOKEN secret.
    const accessToken = String((await getSetting('tiktok_access_token')) ?? '').trim();
    if (accessToken !== '') payload.access_token = accessToken;

    const row = await FbCapiEvent.create({
      platform: 'tiktok',
      eventName: ttEvent,
      eventId,
      order: orderId,
      pixelId,
      workerUrl: String(workerUrl),
      requestPayload: payload,
      status: 'pending',
      attempts: 0,
    });
    scheduleDelivery(row._id);
    return true;
  } catch (err) {
    // TikTok must never break the Purchase flow or the Facebook send.
    console.warn('TikTok event skipped:', eventName, err.message);
    return false;
  }
}

/* ------------------------------------ Facebook ------------------------------------ */

/**
 * Sends one event to Meta (and mirrors it to TikTok first, like Laravel). Returns true when at
 * least one platform accepted it for delivery. `context` carries the CUSTOMER's original
 * ip / userAgent / fbc / fbp / ttclid / ttp / eventSourceUrl / eventTime, because events are
 * confirmed later by staff and must never report the staff member's session.
 */
export async function sendConversion({
  eventName,
  eventId,
  customData = {},
  email = null,
  phone = null,
  orderId = null,
  extraUserData = {},
  context = {},
}) {
  const tiktokQueued = await sendTikTok({ eventName, eventId, customData, email, phone, orderId, extraUserData, context });

  const pixelId = await getSetting('facebook_pixel_id');
  const workerUrl = await getSetting('cf_worker_url');
  const enabled = await getBoolSetting('facebook_pixel_enabled', true);
  if (!pixelId || !workerUrl || !enabled) return tiktokQueued;

  const eventSourceUrl = context.eventSourceUrl ?? `${env.storefrontUrl}/`;

  const userData = {
    client_ip_address: context.ip ?? null,
    client_user_agent: context.userAgent ?? null,
    // No _fbc cookie: rebuild it from fbclid in the event URL.
    fbc: context.fbc || fbcFromUrl(eventSourceUrl),
    fbp: context.fbp ?? null,
  };
  if (email) userData.em = [hash(email)];
  if (phone) userData.ph = [hash(withCountryCode(phone))];

  // Extra matchable parameters (fn, ln, ct, country, external_id), pre-hashed by the caller.
  // Empty hashes are dropped so we never send `[null]` to Meta.
  for (const [key, value] of Object.entries(extraUserData)) {
    const list = [value ?? []].flat().filter(Boolean);
    if (list.length) userData[key] = list;
  }

  const payload = {
    pixel_id: String(pixelId),
    event_name: eventName,
    event_id: eventId,
    event_time: context.eventTime ?? Math.floor(Date.now() / 1000),
    event_source_url: eventSourceUrl,
    user_data: userData,
    custom_data: customData,
  };

  // Leave empty in normal operation: while set, ALL server-side events are test events.
  const testEventCode = await getSetting('fb_test_event_code');
  if (testEventCode) payload.test_event_code = testEventCode;

  const row = await FbCapiEvent.create({
    platform: 'facebook',
    eventName,
    eventId,
    order: orderId,
    pixelId: String(pixelId),
    workerUrl: String(workerUrl),
    requestPayload: payload,
    status: 'pending',
    attempts: 0,
  });
  scheduleDelivery(row._id);
  return true;
}

/* ------------------------------------ delivery ------------------------------------ */

const MAX_ATTEMPTS = 4;
const BACKOFF_MS = [10_000, 30_000, 90_000];

/** Decides whether the worker's answer counts as sent, and whether a failure is worth retrying. */
function judge(platform, status, httpOk, body) {
  let ok;
  let message = null;

  if (platform === 'tiktok') {
    // TikTok answers HTTP 200 with {"code": 0} on success; any other code is an error.
    const code = body && typeof body === 'object' ? body.code : null;
    ok = httpOk && ['string', 'number'].includes(typeof code) && Number(code) === 0;
    if (!ok) {
      let detail = body && typeof body === 'object' ? body.message ?? body.error ?? null : null;
      if (detail && typeof detail === 'object') detail = JSON.stringify(detail);
      const codeText = ['string', 'number'].includes(typeof code) ? ` (${code})` : '';
      message = (detail ? `TikTok error${codeText}: ${detail}` : `TikTok worker returned HTTP ${status}`).slice(0, 1000);
    }
  } else {
    // The worker may return HTTP 200 while relaying an error from Meta.
    const metaError = body && typeof body === 'object' ? body.error ?? null : null;
    ok = httpOk && !metaError;
    if (!ok) message = metaError ? `Meta error: ${JSON.stringify(metaError)}` : `FB CAPI worker returned HTTP ${status}`;
  }

  // 5xx, 408 and 429 are temporary; anything else fails identically every time.
  return { ok, message, retryable: status >= 500 || [408, 429].includes(status) };
}

/** One delivery attempt. Returns the delay (ms) before the next attempt, or null when finished. */
async function deliverOnce(rowId) {
  const row = await FbCapiEvent.findById(rowId).lean();
  if (!row) return null; // pruned: nothing to send

  const attempts = (row.attempts ?? 0) + 1;
  let outcome;
  let status = null;
  let body = null;

  try {
    const response = await fetch(row.workerUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(row.requestPayload),
      signal: AbortSignal.timeout(row.platform === 'tiktok' ? 10_000 : 8_000),
    });
    status = response.status;
    body = await response.json().catch(() => null);
    outcome = judge(row.platform, status, response.ok, body);
  } catch (err) {
    outcome = { ok: false, retryable: true, message: err.message };
  }

  await FbCapiEvent.updateOne(
    { _id: rowId },
    {
      $set: {
        attempts,
        status: outcome.ok ? 'sent' : 'failed',
        errorMessage: outcome.ok ? null : outcome.message,
        ...(status !== null ? { httpStatus: status } : {}),
        ...(body !== null ? { responsePayload: body } : {}),
      },
    }
  );

  if (outcome.ok) return null;
  if (outcome.retryable && attempts < MAX_ATTEMPTS) return BACKOFF_MS[attempts - 1];

  console.error('Conversion event permanently failed:', String(rowId), outcome.message);
  return null;
}

/** Queue handler: one attempt. A temporary failure throws RetryLater with the 10s / 30s / 90s delay. */
export async function deliverConversion(rowId) {
  const next = await deliverOnce(rowId);
  if (next !== null) throw new RetryLater(next);
}

/** Background delivery: the caller (an admin tapping "Confirm Purchase") never waits for Meta. */
export function scheduleDelivery(rowId) {
  // maxAttempts is a safety net only: deliverOnce() already stops after MAX_ATTEMPTS.
  enqueue(JOBS.CONVERSION_DELIVER, { rowId: String(rowId) }, { maxAttempts: MAX_ATTEMPTS + 2 }).catch((err) => {
    console.error('Could not queue conversion delivery:', String(rowId), err.message);
  });
}