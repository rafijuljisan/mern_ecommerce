import { cacheGet, cacheSet } from '../utils/memoryCache.js';
import { assertConfigured, authHeaders, BASE_URL, request, SteadfastError } from './steadfast.js';

/**
 * Steadfast booking, status, return requests, pickup and thana list (the rest of SteadfastService.php;
 * the request wrapper and the customer history check live in steadfast.js).
 */
const DAY_MS = 86_400_000;
const POLICE_KEY = 'steadfast_police_stations_grouped';
let lastGoodStations = null;

const fieldErrors = (body) => Object.values(body.errors ?? {}).flat().filter(Boolean).join(' ');

/** For endpoints whose bodies carry their own "status" field (returns, pickup): only the HTTP status counts. */
async function raw(method, path, data = null) {
  const verb = method.toUpperCase();
  let response;
  try {
    response = await fetch(`${BASE_URL}${path}${verb === 'GET' && data ? `?${new URLSearchParams(data)}` : ''}`, {
      method: verb,
      headers: await authHeaders(),
      body: verb !== 'GET' && data ? JSON.stringify(data) : undefined,
      signal: AbortSignal.timeout(20_000),
    });
  } catch (err) {
    throw new SteadfastError(`Steadfast request failed: ${err.message}`);
  }
  const parsed = await response.json().catch(() => null);
  return { response, body: parsed && typeof parsed === 'object' ? parsed : {} };
}

/* ---------------------------------- orders ---------------------------------- */

/** @returns the 'consignment' object from Steadfast's response */
export async function createOrder(payload) {
  await assertConfigured();
  const body = await request('POST', '/create_order', payload);
  if (!body.consignment) throw new SteadfastError('Steadfast: Booking failed — no consignment returned.');
  return body.consignment;
}

export async function statusByConsignmentId(consignmentId) {
  return (await request('GET', `/status_by_cid/${consignmentId}`)).delivery_status ?? null;
}

/* ---------------------------------- returns ---------------------------------- */

async function returnsRequest(method, path, data = null) {
  await assertConfigured();
  const { response, body } = await raw(method, path, data);

  if (response.status === 422) throw new SteadfastError(fieldErrors(body) || body.message || 'Steadfast refused the return request.', 422);
  if (!response.ok) {
    console.warn('Steadfast returns API error', path, response.status, body);
    throw new SteadfastError(body.message ?? body.error ?? `Steadfast returns request failed (${response.status})`, response.status);
  }
  return body;
}

/** POST /create_return_request. Steadfast refuses (422) a parcel that is delivered, already coming back, or has an open request. */
export function createReturnRequest(consignmentId, reason = null) {
  const payload = { consignment_id: Number(consignmentId) };
  const text = String(reason ?? '').trim();
  if (text !== '') payload.reason = Array.from(text).slice(0, 500).join('');
  return returnsRequest('POST', '/create_return_request', payload);
}

/** One page (10) of return requests, newest first. */
export async function returnRequests(page = 1) {
  const body = await returnsRequest('GET', '/get_return_requests', { page: Math.max(1, page) });
  const rows = body.data ?? body;
  return Array.isArray(rows) ? rows : [];
}

/** Newest return request for a consignment. The API has no filter, so this scans the newest pages (3 = last 30). */
export async function findReturnRequestByConsignment(consignmentId, maxPages = 3) {
  for (let page = 1; page <= maxPages; page += 1) {
    // eslint-disable-next-line no-await-in-loop
    const rows = await returnRequests(page);
    if (!rows.length) break;

    const hit = rows.find((row) => {
      const id = row.consignment_id ?? row.consignment?.consignment_id ?? null;
      return id !== null && String(id) === String(consignmentId);
    });
    if (hit) return hit;
    if (rows.length < 10) break;
  }
  return null;
}

/* ---------------------------------- pickup ---------------------------------- */

/**
 * POST /create_pickup_request. A 409 (a pickup is already pending for this address) is not an error.
 * @returns {Promise<{created: boolean, already_pending: boolean, data: object|null}>}
 */
export async function requestPickup(payload) {
  await assertConfigured();
  const { response, body } = await raw('POST', '/create_pickup_request', payload);

  if (response.status === 409) return { created: false, already_pending: true, data: null };
  if (response.status === 422) throw new SteadfastError(fieldErrors(body) || body.message || 'Steadfast rejected the pickup request.', 422);
  if (!response.ok) {
    console.warn('Steadfast pickup request failed', response.status, body);
    throw new SteadfastError(body.message ?? body.error ?? `Steadfast pickup request failed (${response.status})`, response.status);
  }
  return { created: true, already_pending: false, data: body.data ?? {} };
}

/* ------------------------------- thana list ------------------------------- */

const JUNK_THANA = /^(null|test thana|zone not clear)$/i;

/** {"data":[{"name":"<District>","policestations":[{"name":"<Thana>"}]}]} => { District: [thanas] }, sorted. */
function normalizePoliceStations(body) {
  if (!Array.isArray(body.data) || !body.data.length) {
    throw new SteadfastError('Steadfast: /police_stations returned an unexpected format (missing "data").');
  }

  const grouped = {};
  for (const district of body.data) {
    const name = String(district?.name ?? '').trim();
    if (!name || !Array.isArray(district.policestations)) continue;

    for (const station of district.policestations) {
      const thana = String(station?.name ?? '').trim();
      if (thana && !JUNK_THANA.test(thana)) (grouped[name] ||= []).push(thana);
    }
  }
  if (!Object.keys(grouped).length) throw new SteadfastError('Steadfast: could not parse any district/thana entries from /police_stations.');

  return Object.fromEntries(
    Object.keys(grouped)
      .sort()
      .map((name) => [name, [...new Set(grouped[name])].sort()])
  );
}

/** Grouped thana list, cached for a day. Throws on API / network failure. */
export async function policeStations() {
  await assertConfigured();
  const cached = cacheGet(POLICE_KEY);
  if (cached) return cached;

  const grouped = normalizePoliceStations(await request('GET', '/police_stations'));
  lastGoodStations = grouped;
  return cacheSet(POLICE_KEY, grouped, DAY_MS);
}

/** The last list fetched successfully since this process started (fallback when Steadfast is down), or null. */
export const lastKnownPoliceStations = () => lastGoodStations;