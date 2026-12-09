import { getSetting } from './settingsService.js';

/** Carrybee booking API (port of CarrybeeService.php). Credentials come from the Settings collection. */
export class CarrybeeApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = 'CarrybeeApiError';
    this.status = status;
  }
}

async function baseUrl() {
  return (await getSetting('carrybee_environment', 'sandbox')) === 'production' ? 'https://developers.carrybee.com' : 'https://sandbox.carrybee.com';
}

async function headers() {
  return {
    'Client-ID': String((await getSetting('carrybee_client_id')) ?? ''),
    'Client-Secret': String((await getSetting('carrybee_client_secret')) ?? ''),
    'Client-Context': String((await getSetting('carrybee_client_context')) ?? ''),
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
}

/** The store to book from. Pass a store id to override the default one. */
export async function storeId(override = null) {
  return override || (await getSetting('carrybee_store_id')) || null;
}

/** All configured pickup stores, default store first. */
export async function stores() {
  const raw = await getSetting('carrybee_stores', '');
  let decoded = raw;
  if (typeof raw === 'string') {
    try {
      decoded = JSON.parse(raw);
    } catch {
      decoded = [];
    }
  }

  const list = (Array.isArray(decoded) ? decoded : [])
    .filter((s) => s && typeof s === 'object' && s.store_id)
    .map((s) => ({
      name: String(s.name ?? '').trim() || String(s.store_id),
      store_id: String(s.store_id),
      is_default: Boolean(s.is_default),
    }))
    .sort((a, b) => Number(b.is_default) - Number(a.is_default));

  // Backward compatibility: a single store id saved before multi-store existed.
  const single = await storeId();
  if (!list.length && single) list.push({ name: 'Default Store', store_id: String(single), is_default: true });
  return list;
}

export async function isConfigured() {
  const values = await Promise.all(['carrybee_client_id', 'carrybee_client_secret', 'carrybee_client_context', 'carrybee_store_id'].map((k) => getSetting(k)));
  return values.every(Boolean);
}

async function request(method, path, data = null) {
  const url = `${await baseUrl()}${path}`;
  let response;
  try {
    response = await fetch(url, {
      method: method.toUpperCase(),
      headers: await headers(),
      body: data ? JSON.stringify(data) : undefined,
      signal: AbortSignal.timeout(20_000),
    });
  } catch (err) {
    throw new CarrybeeApiError(`Carrybee request failed: ${err.message}`);
  }

  const parsed = await response.json().catch(() => null);
  const body = parsed && typeof parsed === 'object' ? parsed : {};

  if (response.status >= 400 || body.error === true) {
    let message = body.message ?? `Carrybee request failed (${response.status})`;
    if (body.causes && (!Array.isArray(body.causes) || body.causes.length)) message += ` — ${JSON.stringify(body.causes)}`;
    console.warn('Carrybee API error', url, body);
    throw new CarrybeeApiError(message, response.status);
  }
  return body;
}

export const cities = async () => (await request('GET', '/api/v2/cities')).data?.cities ?? [];
export const zones = async (cityId) => (await request('GET', `/api/v2/cities/${cityId}/zones`)).data?.zones ?? [];
export const areas = async (cityId, zoneId) => (await request('GET', `/api/v2/cities/${cityId}/zones/${zoneId}/areas`)).data?.areas ?? [];

export const createOrder = async (payload) => (await request('POST', '/api/v2/orders', payload)).data?.order ?? {};

/** Carrybee's createOrder response has no tracking URL, so it is built from their public pattern. */
export const trackingUrl = (trackingNumber) => `https://merchant.carrybee.com/order-track/${trackingNumber}`;

export const orderDetails = async (consignmentId) => (await request('GET', `/api/v2/orders/${consignmentId}/details`)).data ?? {};

export const cancelOrder = (consignmentId, reason) => request('POST', `/api/v2/orders/${consignmentId}/cancel`, { cancellation_reason: reason });

export const listStores = async () => (await request('GET', '/api/v2/stores')).data?.stores ?? [];