import { Order } from '../models/Order.js';
import { normalizeBdPhone } from '../utils/bdPhone.js';
import { cacheForget, cacheHas, cacheRemember, cacheSet } from '../utils/memoryCache.js';
import { limitText } from '../utils/text.js';
import { getSetting } from './settingsService.js';
import { JOBS } from '../config/jobs.js';
import { enqueue } from './jobQueue.js';

/**
 * Steadfast client (port of SteadfastService.php). Credentials come from the Settings
 * collection (steadfast_api_key / steadfast_secret_key), exactly like Laravel.
 * Phase 1 covers the request wrapper and the customer history check; booking, returns,
 * payouts and pickup requests are added to this file in Phase 2.
 */
export const BASE_URL = 'https://portal.packzy.com/api/v1';
const SCORE_TTL_MS = 6 * 3600_000;
const PAUSE_KEY = 'steadfast_history_check_paused';
const PAUSE_MS = 60 * 60_000;

export class SteadfastError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = 'SteadfastError';
    this.status = status; // HTTP status, so callers can tell 401 / 429 apart
  }
}

export async function isConfigured() {
  return Boolean((await getSetting('steadfast_api_key')) && (await getSetting('steadfast_secret_key')));
}

export async function authHeaders() {
  return {
    'Api-Key': String((await getSetting('steadfast_api_key')) ?? ''),
    'Secret-Key': String((await getSetting('steadfast_secret_key')) ?? ''),
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
}

export async function assertConfigured() {
  if (!(await isConfigured())) throw new SteadfastError('Steadfast is not configured yet. Add your API credentials in Settings.');
}

const isNumeric = (v) =>
  (typeof v === 'number' && Number.isFinite(v)) || (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)));
const num = (v) => (isNumeric(v) ? Number(v) : null);

/** Low-level request wrapper. GET data goes in the query string, anything else is sent as JSON. */
export async function request(method, path, data = null) {
  const verb = method.toUpperCase();
  const url = `${BASE_URL}${path}${verb === 'GET' && data ? `?${new URLSearchParams(data)}` : ''}`;

  let response;
  try {
    response = await fetch(url, {
      method: verb,
      headers: await authHeaders(),
      body: verb !== 'GET' && data ? JSON.stringify(data) : undefined,
      signal: AbortSignal.timeout(20_000),
    });
  } catch (err) {
    throw new SteadfastError(`Steadfast request failed: ${err.message}`);
  }

  const parsed = await response.json().catch(() => null);
  const body = parsed && typeof parsed === 'object' ? parsed : {};

  // Steadfast is inconsistent about how it reports success in the body: some endpoints use a
  // numeric 200, others the string "success". Treat either as OK.
  const bodyStatus = body.status ?? null;
  const bodyFailed =
    bodyStatus !== null && ![200, '200', 1, '1'].includes(bodyStatus) && String(bodyStatus).toLowerCase() !== 'success';

  if (response.status >= 400 || bodyFailed) {
    const fieldErrors = Object.values(body.errors ?? {}).flat().filter(Boolean).join(' ');
    const message = fieldErrors || body.message || body.error || `Steadfast request failed (${bodyStatus ?? response.status})`;
    console.warn('Steadfast API error', url, body);
    throw new SteadfastError(String(message), response.status);
  }
  return body;
}

/**
 * Customer courier history via /fraud_check/score/{phone}.
 * @returns {Promise<object>} score, level, delivery_ratio, cancellation_ratio, has_history, return_ratio,
 *   total_reports, doubtful_reports, delivered_count, cancelled_count, volume_band, volume_range,
 *   fraud_categories, reasons
 */
export async function fraudCheck(rawPhone) {
  await assertConfigured();

  const phone = normalizeBdPhone(rawPhone);
  if (!phone) throw new SteadfastError('Invalid Bangladeshi phone number.');

  // Steadfast's docs show "Total_parcels" (capital T) but the other keys lowercase: normalise every key.
  const raw = await request('GET', `/fraud_check/score/${phone}`);
  const body = Object.fromEntries(Object.entries(raw).map(([key, value]) => [key.toLowerCase(), value]));

  // Never turn a missing field into a fake 0. A key that is present but null is fine: Steadfast
  // sends null ratios for customers with no courier history yet.
  for (const key of ['delivery_ratio', 'cancellation_ratio']) {
    if (!(key in body)) {
      throw new SteadfastError(
        `Steadfast: /fraud_check/score response is missing "${key}". Keys received: ${Object.keys(body).join(', ')}`
      );
    }
    if (body[key] !== null && !isNumeric(body[key])) {
      throw new SteadfastError(`Steadfast: /fraud_check/score returned an unexpected value for "${key}".`);
    }
  }

  const deliveryRatio = num(body.delivery_ratio);
  const cancellationRatio = num(body.cancellation_ratio);
  const asList = (v) => (v && typeof v === 'object' ? Object.values(v) : []);

  return {
    score: num(body.score),
    level: body.level !== undefined && body.level !== null ? String(body.level) : null,
    delivery_ratio: deliveryRatio,
    cancellation_ratio: cancellationRatio,
    // false = Steadfast has no parcels on record for this number (new customer).
    has_history: deliveryRatio !== null || cancellationRatio !== null,
    return_ratio: num(body.return_ratio),
    total_reports: parseInt(body.total_reports ?? 0, 10) || 0,
    doubtful_reports: Boolean(body.doubtful_reports),
    // Null unless Steadfast shows exact counts. Null = not shown, not 0.
    delivered_count: isNumeric(body.delivered_count) ? parseInt(body.delivered_count, 10) : null,
    cancelled_count: isNumeric(body.cancelled_count) ? parseInt(body.cancelled_count, 10) : null,
    volume_band: body.volume_band !== undefined && body.volume_band !== null ? String(body.volume_band) : null,
    volume_range: body.volume_range !== undefined && body.volume_range !== null ? String(body.volume_range) : null,
    // Keep the keys: the API sends code => times reported (e.g. {"no_response": 3}).
    fraud_categories: body.fraud_categories && typeof body.fraud_categories === 'object' ? body.fraud_categories : [],
    reasons: asList(body.reasons),
  };
}

const scoreKey = (phone) => `steadfast_fraud_score:${phone}`;

/** 6-hour cached fraudCheck(), shared by the Steadfast History card and the aggregated fraud check. */
export async function cachedFraudScore(rawPhone, { fresh = false } = {}) {
  const phone = normalizeBdPhone(rawPhone) ?? String(rawPhone);
  if (fresh) cacheForget(scoreKey(phone));
  return cacheRemember(scoreKey(phone), SCORE_TTL_MS, () => fraudCheck(phone));
}

/**
 * Runs the check for an order's phone number and saves the result on the order. On failure the
 * error is saved too (so the order page can show it) and re-thrown for the caller.
 */
export async function checkAndStore(order, { fresh = false } = {}) {
  let result;
  try {
    if (!order.customerPhone) throw new SteadfastError('This order has no phone number.');
    result = await cachedFraudScore(order.customerPhone, { fresh });
  } catch (err) {
    await Order.updateOne({ _id: order._id }, { $set: { steadfastCheckError: limitText(err.message, 250, '…') } });
    throw err;
  }

  await Order.updateOne(
    { _id: order._id },
    { $set: { steadfastCheckData: result, steadfastCheckedAt: new Date(), steadfastCheckError: null } }
  );
  return result;
}

/**
 * Port of the CheckSteadfastCourierHistory job: display-only lookup right after an order is
 * created. Fire-and-forget; it never throws, so a Steadfast outage can never affect order placement.
 */
export function queueHistoryCheck(orderId) {
  // One attempt only, like Laravel's $tries = 1.
  enqueue(JOBS.STEADFAST_HISTORY_CHECK, { orderId: String(orderId) }, { maxAttempts: 1 }).catch((err) =>
    console.warn('Could not queue Steadfast history check:', err.message)
  );
}

/** Queue handler. Steadfast failures are stored on the order and never thrown. */
export async function runHistoryCheck(orderId) {
  const order = await Order.findById(orderId).select('customerPhone');
  if (!order?.customerPhone || !(await isConfigured())) return;

  // Paused after a 401/429 so automatic checks cannot trigger (or extend) Steadfast's lockout.
  if (cacheHas(PAUSE_KEY)) return;

  try {
    await checkAndStore(order);
  } catch (err) {
    if ([401, 429].includes(err.status)) {
      cacheSet(PAUSE_KEY, true, PAUSE_MS);
      console.warn(`Steadfast history checks paused for 60 minutes (HTTP ${err.status}).`);
    }
    console.warn('Steadfast courier history check failed', String(orderId), err.message);
  }
}