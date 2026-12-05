/**
 * Decides WHERE an order came from (port of Laravel's App\Services\TrafficSource).
 *
 * In Laravel the first/last touch lived in cookies set by a middleware. Here the storefront
 * stores them in the browser and sends them with the order as raw touches:
 *   attribution: { first, last }   // { utm_source, utm_medium, utm_campaign, utm_term, utm_content,
 *                                  //   utm_id, fbclid, gclid, ttclid, referrer_host, landing_path }
 *   tracking:    { fbc, fbp, ttclid, ttp, landingUrl }
 * The classification itself always happens on the server, using the real User-Agent.
 */

/** key => label (single source of truth for badges, filters, CSV). */
export const SOURCES = {
  facebook_ads: 'Facebook / Instagram Ads',
  tiktok_ads: 'TikTok Ads',
  google_ads: 'Google Ads',
  messenger_ads: 'Messenger (Ads)',
  messenger: 'Messenger',
  whatsapp: 'WhatsApp',
  phone: 'Phone Call',
  facebook_organic: 'Facebook (Organic)',
  instagram_organic: 'Instagram (Organic)',
  tiktok_organic: 'TikTok (Organic)',
  youtube: 'YouTube',
  google_organic: 'Google (Search)',
  email: 'Email / SMS',
  referral: 'Other Website',
  direct: 'Direct',
  manual_other: 'Manual / Other',
};

/** Choices staff can pick when creating an order by hand. */
export const MANUAL_SOURCES = ['messenger_ads', 'messenger', 'whatsapp', 'phone', 'manual_other'];

const PAID_MEDIUMS = ['cpc', 'ppc', 'paid', 'paidsocial', 'paid-social', 'paid_social', 'display', 'cpm', 'ads', 'ad', 'paid_ad', 'paid-ad'];
const TOUCH_FIELDS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'utm_id', 'fbclid', 'ttclid'];

export const sourceLabel = (key) => (key && SOURCES[key] ? SOURCES[key] : 'Unknown');

const clean = (value) => (typeof value === 'string' && value.trim() !== '' ? value.trim().slice(0, 150) : null);

export function buildTouch(query = {}, referrerHost = null, userAgent = '', landingPath = null) {
  const touch = {};
  for (const field of TOUCH_FIELDS) touch[field] = clean(query[field]);

  touch.gclid = clean(query.gclid) ?? clean(query.gbraid) ?? clean(query.wbraid);
  touch.referrer_host = referrerHost ? String(referrerHost).slice(0, 120) : null;
  touch.landing_path = landingPath ? String(landingPath).slice(0, 120) : null;
  touch.at = new Date().toISOString();
  touch.source = classify(touch, userAgent);

  // "Weak" = guessed from the in-app-browser user agent only (no UTM, click id or referrer).
  touch.weak =
    touch.source !== 'direct' &&
    !touch.utm_source && !touch.fbclid && !touch.gclid && !touch.ttclid && !touch.referrer_host;

  return touch;
}

/** 0 = direct, 1 = weak guess, 2 = real marketing signal. */
export function rank(touch) {
  if ((touch?.source ?? 'direct') === 'direct') return 0;
  return touch.weak ? 1 : 2;
}

export function classify(t, ua = '') {
  const src = String(t.utm_source ?? '').trim().toLowerCase().replace(/[-\s.]/g, '_');
  const med = String(t.utm_medium ?? '').trim().toLowerCase();
  const host = String(t.referrer_host ?? '').toLowerCase();

  const hasFb = Boolean(t.fbclid);
  const hasTt = Boolean(t.ttclid);
  const hasG = Boolean(t.gclid);

  // 1) Explicit UTM tags win.
  if (src !== '') {
    const paid = PAID_MEDIUMS.includes(med) || src.endsWith('_ads') || src.endsWith('_ad');
    const base = src.replace(/_ads?$/, '');

    if (['messenger', 'fb_messenger', 'facebook_messenger', 'm_me'].includes(base)) return paid ? 'messenger_ads' : 'messenger';
    if (['facebook', 'fb', 'meta'].includes(base)) return paid || (med === '' && hasFb) ? 'facebook_ads' : 'facebook_organic';
    if (['instagram', 'ig'].includes(base)) return paid || (med === '' && hasFb) ? 'facebook_ads' : 'instagram_organic';
    if (['tiktok', 'tt'].includes(base)) return paid || hasTt ? 'tiktok_ads' : 'tiktok_organic';
    if (['google', 'adwords'].includes(base)) return paid || hasG ? 'google_ads' : 'google_organic';
    if (['youtube', 'yt'].includes(base)) return 'youtube';
    if (['whatsapp', 'wa'].includes(base)) return 'whatsapp';
    if (['email', 'mail', 'newsletter', 'sms'].includes(base)) return 'email';
    return 'referral';
  }

  // 2) Ad click ids.
  if (hasTt) return 'tiktok_ads';
  if (hasG) return 'google_ads';

  // 3) Messenger (in-app browser or referrer).
  const messengerUa = /MessengerForiOS|MessengerLite|Orca-Android|FB_IAB\/MESSENGER/i.test(ua);
  const messengerHost = /(^|\.)(messenger\.com|m\.me)$/.test(host);
  if (messengerUa || messengerHost) return hasFb ? 'messenger_ads' : 'messenger';

  // 4) fbclid with no UTM. NOTE: Facebook also appends fbclid to organic link clicks,
  //    so add UTMs to your ads for a reliable paid / organic split.
  if (hasFb) return 'facebook_ads';

  // 5) Referrer host.
  if (host !== '') {
    if (/(^|\.)(facebook\.com|fb\.com|fb\.me|fb\.watch)$/.test(host)) return 'facebook_organic';
    if (/(^|\.)instagram\.com$/.test(host)) return 'instagram_organic';
    if (/(^|\.)tiktok\.com$/.test(host)) return 'tiktok_organic';
    if (/(^|\.)(youtube\.com|youtu\.be)$/.test(host)) return 'youtube';
    if (/(^|\.)(google\.[a-z.]{2,}|bing\.com|duckduckgo\.com|yahoo\.[a-z.]{2,}|yandex\.[a-z.]{2,})$/.test(host)) return 'google_organic';
    if (/(^|\.)(whatsapp\.com|wa\.me)$/.test(host)) return 'whatsapp';
    return 'referral';
  }

  // 6) In-app browsers strip the referrer: weak hint only.
  if (/FBAN|FBAV|FB_IAB/i.test(ua)) return 'facebook_organic';
  if (/Instagram/i.test(ua)) return 'instagram_organic';
  if (/musical_ly|BytedanceWebview|TikTok/i.test(ua)) return 'tiktok_organic';

  return 'direct';
}

/** A touch built from a page URL's query string (the page the customer is checking out from). */
export function touchFromUrl(url, userAgent = '') {
  try {
    const parsed = new URL(String(url));
    return buildTouch(Object.fromEntries(parsed.searchParams), null, userAgent, parsed.pathname);
  } catch {
    return null;
  }
}

function touchFromRaw(raw, userAgent) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  return buildTouch(raw, raw.referrer_host ?? null, userAgent, raw.landing_path ?? null);
}

function toColumns(first, last) {
  const f = first ?? {};
  return {
    trafficSource: f.source ?? 'direct',
    utmSource: f.utm_source ?? null,
    utmMedium: f.utm_medium ?? null,
    utmCampaign: f.utm_campaign ?? null,
    utmTerm: f.utm_term ?? null,
    utmContent: f.utm_content ?? null,
    utmId: f.utm_id ?? null,
    fbclid: f.fbclid ?? null,
    gclid: f.gclid ?? null,
    referrerHost: f.referrer_host ?? null,
    lastTouchSource: last?.source ?? null,
    lastTouch: last ?? null,
  };
}

/**
 * Order attribution columns for a storefront order (port of TrafficSource::fromRequest()).
 * Never throws: bad attribution data must not block an order.
 */
export function fromPayload({ attribution, tracking } = {}, userAgent = '') {
  try {
    let first = touchFromRaw(attribution?.first, userAgent);
    let last = touchFromRaw(attribution?.last, userAgent);

    // Stored touches missing or weaker than the page URL (cookie loss, in-app browser): recover from the URL.
    const fromUrl = tracking?.landingUrl ? touchFromUrl(tracking.landingUrl, userAgent) : null;
    if (fromUrl && rank(fromUrl) === 2) {
      if (!first || rank(first) < 2) first = fromUrl;
      if (!last) last = fromUrl;
    }

    // Visitors with no stored touch at all: fall back to the pixel cookies.
    if (!first && !last) {
      if (tracking?.ttclid) first = { source: 'tiktok_ads' };
      else if (tracking?.fbc) first = { source: 'facebook_ads' };
    }

    return toColumns(first ?? last, last);
  } catch {
    return toColumns(null, null);
  }
}

/** Staff typed the order in by hand (Messenger / WhatsApp / phone ...). */
export function forManual(source) {
  const key = MANUAL_SOURCES.includes(source) ? source : 'manual_other';
  return { ...toColumns(null, null), trafficSource: key };
}