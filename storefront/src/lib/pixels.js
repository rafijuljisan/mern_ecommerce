import { api } from '@/lib/api';

const CURRENCY = 'BDT';
const FB_SRC = 'https://connect.facebook.net/en_US/fbevents.js';
const TT_SRC = 'https://analytics.tiktok.com/i18n/pixel/events.js';
const TT_METHODS = ['page', 'track', 'identify', 'instances', 'debug', 'on', 'off', 'once', 'ready', 'alias', 'group', 'enableCookie', 'disableCookie'];
const DEDUPE_MS = 2000;

const installed = { facebook: false, tiktok: false };
const recent = new Map();

const cookie = (name) => {
  try {
    return (
      document.cookie
        .split('; ')
        .find((row) => row.startsWith(`${name}=`))
        ?.slice(name.length + 1) || undefined
    );
  } catch {
    return undefined;
  }
};

function installFacebook(id) {
  if (!window.fbq) {
    const fbq = function fbq() {
      // eslint-disable-next-line prefer-rest-params
      if (fbq.callMethod) fbq.callMethod.apply(fbq, arguments);
      // eslint-disable-next-line prefer-rest-params
      else fbq.queue.push(arguments);
    };
    fbq.push = fbq;
    fbq.loaded = true;
    fbq.version = '2.0';
    fbq.queue = [];
    window.fbq = fbq;
    window._fbq = fbq;

    const script = document.createElement('script');
    script.async = true;
    script.src = FB_SRC;
    document.head.appendChild(script);
  }

  window.fbq('init', id);
  window.fbq('track', 'PageView');
}

function installTikTok(id) {
  const ttq = (window.ttq = window.ttq || []);
  window.TiktokAnalyticsObject = 'ttq';

  if (!ttq.load) {
    const defer = (target, method) => {
      target[method] = (...args) => target.push([method, ...args]);
    };
    TT_METHODS.forEach((method) => defer(ttq, method));

    ttq.instance = (key) => {
      const instance = (ttq._i && ttq._i[key]) || [];
      TT_METHODS.forEach((method) => defer(instance, method));
      return instance;
    };

    ttq.load = (key, options) => {
      ttq._i = ttq._i || {};
      ttq._i[key] = [];
      ttq._i[key]._u = TT_SRC;
      ttq._t = ttq._t || {};
      ttq._t[key] = Date.now();
      ttq._o = ttq._o || {};
      ttq._o[key] = options || {};

      const script = document.createElement('script');
      script.async = true;
      script.src = `${TT_SRC}?sdkid=${key}&lib=ttq`;
      document.head.appendChild(script);
    };
  }

  ttq.load(id);
  ttq.page();
}

/** Installs each pixel once and sends its first PageView. Pass an empty id to keep a platform off. */
export function initPixels({ facebookId = '', tiktokId = '' } = {}) {
  if (facebookId && !installed.facebook) {
    installed.facebook = true;
    installFacebook(facebookId);
  }
  if (tiktokId && !installed.tiktok) {
    installed.tiktok = true;
    installTikTok(tiktokId);
  }
}

/** Call on every route change after the first one. */
export function pixelPageView() {
  if (installed.facebook) window.fbq('track', 'PageView');
  if (installed.tiktok) window.ttq.page();
}

/**
 * Sends a standard event (ViewContent | AddToCart | InitiateCheckout) from the browser pixel AND to the
 * server, with one shared event id so Meta / TikTok count it once.
 *   dedupeKey  ignores a second call with the same key within 2 seconds (React StrictMode double effects)
 */
export function trackEvent(name, { contentIds = [], contentName, value = 0, quantity = 1, dedupeKey } = {}) {
  if (!installed.facebook && !installed.tiktok) return;

  if (dedupeKey) {
    const now = Date.now();
    if (now - (recent.get(dedupeKey) ?? 0) < DEDUPE_MS) return;
    recent.set(dedupeKey, now);
  }

  const eventId = window.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  const ids = contentIds.filter(Boolean).map(String);
  const amount = Number.isFinite(Number(value)) ? Number(value) : 0;

  if (installed.facebook) {
    window.fbq(
      'track',
      name,
      { content_ids: ids, content_type: 'product', content_name: contentName, value: amount, currency: CURRENCY, num_items: quantity },
      { eventID: eventId }
    );
  }

  if (installed.tiktok) {
    window.ttq.track(
      name,
      {
        contents: ids.map((id) => ({ content_id: id, content_type: 'product', content_name: contentName })),
        value: amount,
        currency: CURRENCY,
        quantity,
      },
      { event_id: eventId }
    );
  }

  // Server copy: also reaches Meta / TikTok when an ad blocker stops the browser pixel.
  try {
    fetch(`${api.defaults.baseURL}/t/event`, {
      method: 'POST',
      keepalive: true,
      credentials: 'omit',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        eventId,
        contentIds: ids,
        contentName,
        value: amount,
        numItems: quantity,
        url: window.location.href,
        fbp: cookie('_fbp'),
        fbc: cookie('_fbc'),
        ttp: cookie('_ttp'),
        ttclid: new URLSearchParams(window.location.search).get('ttclid') ?? undefined,
      }),
    }).catch(() => {});
  } catch {
    /* tracking never shows an error to the visitor */
  }
}