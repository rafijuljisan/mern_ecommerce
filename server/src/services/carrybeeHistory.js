import { env } from '../config/env.js';
import { normalizeBdPhone } from '../utils/bdPhone.js';
import { cacheForget, cacheGet, cacheHas, cacheRemember, cacheSet } from '../utils/memoryCache.js';

/**
 * Customer delivery history from the Carrybee merchant dashboard (port of CarrybeeHistoryService.php).
 * Carrybee has no public API for this, so it logs in the way the dashboard does (NextAuth
 * credentials login) and calls the dashboard's own customer lookup. Credentials are the merchant
 * dashboard login (CARRYBEE_PHONE / CARRYBEE_PASSWORD), not the booking API keys.
 */
const DASHBOARD = 'https://merchant.carrybee.com';
const API_BASE = 'https://api-merchant.carrybee.com';
const SESSION_KEY = 'carrybee_dashboard_session';
const PAUSE_KEY = 'carrybee_dashboard_login_paused';
const SESSION_MS = 20 * 60_000;
const PAUSE_MS = 15 * 60_000;
const RESULT_MS = 6 * 3600_000;
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)';

export class CarrybeeError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = 'CarrybeeError';
    this.status = status;
  }
}

export const isConfigured = () => Boolean(env.CARRYBEE_PHONE && env.CARRYBEE_PASSWORD);

/** Minimal cookie jar: the login flow needs the NextAuth cookies carried between the three calls. */
function createJar() {
  const cookies = new Map();
  return {
    absorb(response) {
      for (const line of response.headers.getSetCookie?.() ?? []) {
        const [pair] = line.split(';');
        const at = pair.indexOf('=');
        if (at < 1) continue;
        const name = pair.slice(0, at).trim();
        const value = pair.slice(at + 1).trim();
        if (value === '') cookies.delete(name);
        else cookies.set(name, value);
      }
    },
    header: () => [...cookies].map(([name, value]) => `${name}=${value}`).join('; '),
  };
}

function pauseLogins() {
  cacheSet(PAUSE_KEY, true, PAUSE_MS);
  console.warn('Carrybee dashboard login failed; paused for 15 minutes.');
}

async function login() {
  if (cacheHas(PAUSE_KEY)) throw new CarrybeeError('Carrybee login is paused after a recent failure. It will retry automatically.');

  const jar = createJar();
  const headers = () => ({
    'User-Agent': USER_AGENT,
    Accept: 'application/json',
    Referer: `${DASHBOARD}/login`,
    ...(jar.header() ? { Cookie: jar.header() } : {}),
  });
  const signal = () => AbortSignal.timeout(20_000);

  // Step 1: CSRF token
  const csrfResponse = await fetch(`${DASHBOARD}/api/auth/csrf`, { headers: headers(), signal: signal() });
  jar.absorb(csrfResponse);
  const csrf = (await csrfResponse.json().catch(() => ({})))?.csrfToken;
  if (!csrf) throw new CarrybeeError('Carrybee login: could not get a CSRF token.');

  // Step 2: credentials login. Redirects are off so a rejected login (redirect with ?error=...) is visible.
  const loginResponse = await fetch(`${DASHBOARD}/api/auth/callback/login?`, {
    method: 'POST',
    redirect: 'manual',
    headers: { ...headers(), 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      phone: `+88${env.CARRYBEE_PHONE.replace(/^\+?88/, '')}`,
      password: env.CARRYBEE_PASSWORD,
      csrfToken: csrf,
      callbackUrl: `${DASHBOARD}/login`,
    }),
    signal: signal(),
  });
  jar.absorb(loginResponse);

  if ((loginResponse.headers.get('location') ?? '').includes('error=')) {
    pauseLogins();
    throw new CarrybeeError('Carrybee rejected the dashboard login. Check CARRYBEE_PHONE / CARRYBEE_PASSWORD.');
  }

  // Step 3: session
  const sessionResponse = await fetch(`${DASHBOARD}/api/auth/session`, { headers: headers(), signal: signal() });
  const data = (await sessionResponse.json().catch(() => null)) ?? {};
  const token = data.accessToken ?? null;
  const business = data.user?.selectedBusinessId ?? null;

  if (!token || !business) {
    pauseLogins();
    throw new CarrybeeError('Carrybee login did not return a usable session.');
  }
  return { token: String(token), business: String(business) };
}

let loginInFlight = null;

async function session() {
  const cached = cacheGet(SESSION_KEY);
  if (cached) return cached;

  // One login at a time, even when several lookups start together.
  if (!loginInFlight) {
    loginInFlight = login()
      .then((data) => cacheSet(SESSION_KEY, data, SESSION_MS))
      .finally(() => {
        loginInFlight = null;
      });
  }
  return loginInFlight;
}

const emptyHistory = () => ({ success: 0, cancel: 0, total: 0, success_ratio: null, total_orders: 0, fraud_count: 0, has_history: false });

/**
 * Maps Carrybee's fields onto the success/cancel shape the other couriers use. success_rate (a
 * percentage) is preferred over total - cancelled, because "total_order" may include parcels still in transit.
 */
function normalizeCustomer(data) {
  const totalOrders = Math.max(0, parseInt(data.total_order ?? 0, 10) || 0);
  const cancel = Math.max(0, parseInt(data.cancelled_order ?? 0, 10) || 0);
  const rate = data.success_rate !== null && data.success_rate !== '' && Number.isFinite(Number(data.success_rate)) ? Number(data.success_rate) : null;

  let success = rate !== null ? Math.round((totalOrders * rate) / 100) : Math.max(0, totalOrders - cancel);
  success = Math.max(0, Math.min(success, totalOrders));
  const total = success + cancel;

  return {
    success,
    cancel,
    total,
    success_ratio: total > 0 ? Math.round((success / total) * 10000) / 100 : null,
    total_orders: totalOrders,
    fraud_count: Math.max(0, parseInt(data.fraud_count ?? 0, 10) || 0),
    has_history: totalOrders > 0,
  };
}

async function fetchCustomer(phone, allowRelogin = true) {
  const { token, business } = await session();

  const response = await fetch(`${API_BASE}/api/v2/businesses/${encodeURIComponent(business)}/customers/${phone}`, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json', Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(20_000),
  });

  // Expired / revoked token: drop the cached session and retry once.
  if ([401, 403].includes(response.status) && allowRelogin) {
    cacheForget(SESSION_KEY);
    return fetchCustomer(phone, false);
  }

  const body = await response.json().catch(() => null);

  // 404 "Customer not found" = a number Carrybee never delivered to. That is "unknown", not an error.
  if (response.status === 404 && String(body?.message ?? '').toLowerCase().includes('not found')) return emptyHistory();

  if (!response.ok) {
    console.warn('Carrybee customer lookup failed', response.status);
    throw new CarrybeeError(`Carrybee customer lookup failed (HTTP ${response.status}).`, response.status);
  }
  if (!body || typeof body.data !== 'object' || body.data === null || Array.isArray(body.data)) {
    throw new CarrybeeError('Carrybee: unexpected customer response (missing "data").');
  }
  return normalizeCustomer(body.data);
}

/** @returns {Promise<{success, cancel, total, success_ratio, total_orders, fraud_count, has_history}>} */
export async function check(rawPhone, { fresh = false } = {}) {
  if (!isConfigured()) throw new CarrybeeError('Carrybee dashboard login is not configured (CARRYBEE_PHONE / CARRYBEE_PASSWORD).');

  const phone = normalizeBdPhone(rawPhone);
  if (!phone) throw new CarrybeeError('Invalid Bangladeshi phone number.');

  const key = `carrybee_customer_history:${phone}`;
  if (fresh) cacheForget(key);

  // Failures are never cached (cacheRemember stores nothing when the loader throws).
  return cacheRemember(key, RESULT_MS, () => fetchCustomer(phone));
}