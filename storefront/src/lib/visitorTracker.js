/**
 * Visitor tracking + marketing attribution for the storefront.
 *   - call initTracking() once, then trackPage() on EVERY route change
 *   - at checkout send  attribution: getAttribution()  with the order
 *   - never start it for logged-in staff: pass `isStaff` to initTracking()
 * The API address comes from VITE_API_URL (e.g. https://api.yourshop.com/api).
 * The storefront origin must be listed in the server's CLIENT_URLS.
 */
const API = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const PING_MS = 30_000;
const DAY_MS = 86_400_000;

const storage = {
  get(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* private mode: tracking simply works without persistence */
    }
  },
};

let enabled = false;
let timer = null;
let previousUrl = '';
let lastView = { key: '', at: 0 };
const pageLoadReferrer = document.referrer || '';

function post(path, body, extraHeaders = {}) {
  return fetch(`${API}${path}`, {
    method: 'POST',
    keepalive: true,
    credentials: 'omit',
    headers: { 'Content-Type': 'application/json', ...extraHeaders },
    body: JSON.stringify(body),
  });
}

const keys = () => ({ visitor: storage.get('cv_vid') || undefined, session: storage.get('cv_sid') || undefined });

/* ------------------------------------------ visitor tracking ------------------------------------------ */

export function trackPage() {
  if (!enabled) return;

  const key = location.pathname + location.search;
  const now = Date.now();
  if (lastView.key === key && now - lastView.at < 1500) return; // double fire on first load
  lastView = { key, at: now };

  // First view of a page load uses the real referrer; later in-app navigations use the previous page.
  const ref = previousUrl ? location.origin + previousUrl : pageLoadReferrer;
  previousUrl = key;

  captureAttribution();

  post('/t/pv', { ...keys(), path: location.pathname, qs: location.search, ref, title: document.title })
    .then(async (response) => {
      if (response.status !== 200) return;
      const data = await response.json();
      storage.set('cv_vid', data.visitor);
      storage.set('cv_sid', data.session);
      startPings();
    })
    .catch(() => {});
}

function startPings() {
  if (timer) return;
  timer = setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    post('/t/ping', keys())
      .then((response) => {
        if (response.status === 410) {
          lastView = { key: '', at: 0 }; // session expired: count this as a fresh visit
          trackPage();
        }
      })
      .catch(() => {});
  }, PING_MS);
}

export function initTracking({ isStaff = false } = {}) {
  if (enabled || isStaff) return;
  enabled = true;
  window.addEventListener('pageshow', (event) => event.persisted && trackPage());
  trackPage();
}

/* ---------------------------------------- marketing attribution ---------------------------------------- */

const FIELDS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'utm_id', 'fbclid', 'gclid', 'ttclid'];

function externalReferrerHost() {
  try {
    const host = new URL(document.referrer).hostname.replace(/^www\./, '').toLowerCase();
    const site = location.hostname.replace(/^www\./, '').toLowerCase();
    return host && host !== site && !host.endsWith(`.${site}`) ? host : null;
  } catch {
    return null;
  }
}

function currentTouch() {
  const query = new URLSearchParams(location.search);
  const touch = { landing_path: location.pathname.slice(0, 120), at: new Date().toISOString() };

  for (const field of FIELDS) {
    const value = query.get(field);
    if (value) touch[field] = value.slice(0, 150);
  }
  touch.gclid ??= query.get('gbraid') ?? query.get('wbraid') ?? undefined;

  const referrer = externalReferrerHost();
  if (referrer) touch.referrer_host = referrer;
  return touch;
}

const hasSignal = (touch) => Boolean(touch && (touch.utm_source || touch.fbclid || touch.gclid || touch.ttclid || touch.referrer_host));

function read(key) {
  try {
    const stored = JSON.parse(storage.get(key));
    return stored && stored.exp > Date.now() ? stored.touch : null;
  } catch {
    return null;
  }
}

const write = (key, touch, days) => storage.set(key, JSON.stringify({ touch, exp: Date.now() + days * DAY_MS }));

/** First touch (90 days) is only replaced by a stronger one; last touch (30 days) follows every real marketing signal. */
export function captureAttribution() {
  const touch = currentTouch();
  const first = read('ts_first');

  if (!first || (!hasSignal(first) && hasSignal(touch))) write('ts_first', touch, 90);
  if (hasSignal(touch)) write('ts_last', touch, 30);
}

/** Send this with the order:  { attribution: getAttribution(), tracking: { landingUrl, fbc, fbp, ttclid, ttp } } */
export function getAttribution() {
  return { first: read('ts_first'), last: read('ts_last') };
}

/* ------------------------------------------------ search ------------------------------------------------ */

/** Call after a storefront search. Pass the customer's access token when logged in (optional). */
export function logSearch(query, resultsCount, accessToken) {
  if (!enabled) return;
  post('/t/search', { query, resultsCount, visitor: keys().visitor }, accessToken ? { Authorization: `Bearer ${accessToken}` } : {}).catch(() => {});
}

export const popularSearches = () => fetch(`${API}/t/search/popular`).then((r) => r.json()).then((r) => r.data);

export const recentSearches = (accessToken) =>
  fetch(`${API}/t/search/recent?visitor=${keys().visitor ?? ''}`, { headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {} })
    .then((r) => r.json())
    .then((r) => r.data);