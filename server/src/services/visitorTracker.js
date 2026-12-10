import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { PageView } from '../models/PageView.js';
import { VisitSession } from '../models/VisitSession.js';

/**
 * First-party visitor tracking (port of Laravel's VisitorTracker).
 * The storefront sends page views and a 30 s heartbeat to /api/t/*. The visitor and session keys live in
 * the storefront's own storage and travel in the request body (no cookies), so it also works when the
 * storefront and the API are on different domains. No IP address is stored.
 */
export const SESSION_MINUTES = 30;
const SESSION_MS = SESSION_MINUTES * 60_000;
const DAY_MS = 86_400_000;

const BOT_PATTERN =
  /(bot|crawl|spider|slurp|headless|lighthouse|pagespeed|gtmetrix|pingdom|monitor|facebookexternalhit|facebookcatalog|bingpreview|python|curl|wget|httpclient|libwww|go-http|node-fetch|axios|scrapy|phantomjs|puppeteer|playwright|selenium)/i;

const BLOCKED_PATHS = ['/admin', '/api', '/_t'];
const KEY_PATTERN = /^[a-f0-9]{32}$/;

/** [host regex, display name, medium] */
const HOST_MAP = [
  [/(^|\.)google\.[a-z.]{2,}$/, 'Google', 'search'],
  [/(^|\.)bing\.com$/, 'Bing', 'search'],
  [/(^|\.)duckduckgo\.com$/, 'DuckDuckGo', 'search'],
  [/(^|\.)yahoo\.[a-z.]{2,}$/, 'Yahoo', 'search'],
  [/(^|\.)yandex\.[a-z.]{2,}$/, 'Yandex', 'search'],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me|fb\.watch)$/, 'Facebook', 'social'],
  [/(^|\.)instagram\.com$/, 'Instagram', 'social'],
  [/(^|\.)messenger\.com$/, 'Messenger', 'social'],
  [/(^|\.)(youtube\.com|youtu\.be)$/, 'YouTube', 'social'],
  [/(^|\.)tiktok\.com$/, 'TikTok', 'social'],
  [/(^|\.)(twitter\.com|x\.com|t\.co)$/, 'X', 'social'],
  [/(^|\.)(linkedin\.com|lnkd\.in)$/, 'LinkedIn', 'social'],
  [/(^|\.)(pinterest\.[a-z.]{2,}|pin\.it)$/, 'Pinterest', 'social'],
  [/(^|\.)(whatsapp\.com|wa\.me)$/, 'WhatsApp', 'social'],
  [/(^|\.)(t\.me|telegram\.org)$/, 'Telegram', 'social'],
  [/(^|\.)reddit\.com$/, 'Reddit', 'social'],
];

const UTM_ALIASES = new Map([
  ['fb', 'Facebook'],
  ['facebook', 'Facebook'],
  ['ig', 'Instagram'],
  ['instagram', 'Instagram'],
  ['google', 'Google'],
  ['youtube', 'YouTube'],
  ['yt', 'YouTube'],
  ['tiktok', 'TikTok'],
  ['whatsapp', 'WhatsApp'],
  ['messenger', 'Messenger'],
  ['twitter', 'X'],
  ['x', 'X'],
  ['telegram', 'Telegram'],
  ['bing', 'Bing'],
]);

const PAID_MEDIUMS = new Set(['cpc', 'ppc', 'paid', 'paidsocial', 'paid-social', 'paid_social', 'display', 'cpm', 'ads', 'ad']);
const EMAIL_MEDIUMS = new Set(['email', 'e-mail', 'newsletter', 'sms']);
const SOCIAL_MEDIUMS = new Set(['social', 'social-media', 'sm', 'organic-social']);
const SEARCH_MEDIUMS = new Set(['organic', 'search', 'seo']);

/* -------------------------------------------- helpers -------------------------------------------- */

const text = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const validKey = (value) => (typeof value === 'string' && KEY_PATTERN.test(value) ? value : null);
const newKey = () => crypto.randomBytes(16).toString('hex');
const cleanHost = (host) => String(host ?? '').trim().toLowerCase().replace(/^www\./, '');
const titleCase = (value) => value.toLowerCase().replace(/\b\p{L}/gu, (char) => char.toUpperCase());

function hostOf(url) {
  try {
    return cleanHost(new URL(url).hostname);
  } catch {
    return '';
  }
}

function normalisePath(raw) {
  let path = '/';
  try {
    path = new URL(String(raw ?? '/'), 'http://local').pathname || '/';
  } catch {
    path = '/';
  }

  if (path.length > 1) path = path.replace(/\/+$/, '') || '/';
  path = path.slice(0, 255);

  const blocked = BLOCKED_PATHS.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
  return blocked ? null : path;
}

const shouldIgnore = (userAgent) => userAgent.length < 20 || BOT_PATTERN.test(userAgent);

/* ------------------------------------------ traffic source ------------------------------------------ */

function mediumFromUtm(medium) {
  if (!medium) return null;
  if (PAID_MEDIUMS.has(medium)) return 'paid';
  if (EMAIL_MEDIUMS.has(medium)) return 'email';
  if (SOCIAL_MEDIUMS.has(medium)) return 'social';
  if (SEARCH_MEDIUMS.has(medium)) return 'search';
  return 'referral';
}

const matchHost = (host) => {
  const found = HOST_MAP.find(([pattern]) => pattern.test(host));
  return found ? [found[1], found[2]] : null;
};

const mediumForSource = (source) => HOST_MAP.find(([, name]) => name === source)?.[2] ?? null;

/** @returns {[string, string, string|null]} [source, medium, referrer host] */
export function classifySource({ qs, ref, siteHost }) {
  const params = new URLSearchParams(String(qs ?? '').replace(/^\?/, ''));
  const param = (key) => (params.get(key) ?? '').trim().toLowerCase();

  const refHost = hostOf(ref);
  const external = refHost !== '' && refHost !== siteHost && !refHost.endsWith(`.${siteHost}`);
  const refStore = external ? refHost.slice(0, 120) : null;

  // 1) Explicit campaign tags win.
  const utmSource = param('utm_source');
  if (utmSource) {
    const source = UTM_ALIASES.get(utmSource) ?? titleCase(utmSource.replace(/[-_+]/g, ' ')).slice(0, 50);
    const medium = mediumFromUtm(param('utm_medium')) ?? mediumForSource(source) ?? 'referral';
    return [source, medium, refStore];
  }

  // 2) Google Ads click ids.
  if (param('gclid') || param('gbraid') || param('wbraid')) return ['Google', 'paid', refStore];

  // 3) A real external referrer.
  if (external) {
    const matched = matchHost(refHost);
    return [matched?.[0] ?? refHost.slice(0, 60), matched?.[1] ?? 'referral', refStore];
  }

  // 4) Facebook in-app browsers strip the referrer but keep fbclid.
  if (param('fbclid')) return ['Facebook', 'social', null];

  return ['Direct', 'direct', null];
}

/* ---------------------------------------- geo + user agent ---------------------------------------- */

const firstHeader = (headers, names) => names.map((name) => String(headers?.[name] ?? '').trim()).find(Boolean) ?? '';

/** Country / city from CDN or proxy headers (Cloudflare, CloudFront, Vercel). */
function geoFrom(headers) {
  const code = firstHeader(headers, ['cf-ipcountry', 'cloudfront-viewer-country', 'x-vercel-ip-country', 'x-country-code']).toUpperCase();
  const country = /^[A-Z]{2}$/.test(code) && !['XX', 'T1'].includes(code) ? code : null;

  let city = firstHeader(headers, ['cf-ipcity', 'cloudfront-viewer-city', 'x-vercel-ip-city']);
  try {
    city = decodeURIComponent(city);
  } catch {
    // keep the raw value
  }
  return [country, city.trim().slice(0, 80) || null];
}

const BROWSERS = [
  ['Facebook App', /FBAN|FBAV|FB_IAB/i],
  ['Instagram App', /Instagram/i],
  ['TikTok App', /musical_ly|BytedanceWebview|TikTok/i],
  ['Edge', /Edg(e|A|iOS)?\//i],
  ['Opera', /OPR\/|Opera/i],
  ['Samsung Internet', /SamsungBrowser/i],
  ['UC Browser', /UCBrowser|UCWEB/i],
  ['Firefox', /Firefox|FxiOS/i],
  ['Chrome', /Chrome|CriOS/i],
  ['Safari', /Safari/i],
  ['IE', /MSIE|Trident/i],
];

const SYSTEMS = [
  ['Android', /Android/i],
  ['iOS', /iPhone|iPad|iPod/i],
  ['Windows', /Windows/i],
  ['macOS', /Macintosh|Mac OS X/i],
  ['Linux', /Linux|X11/i],
];

export function parseUserAgent(ua) {
  let device = 'desktop';
  if (/ipad|tablet|kindle|silk|playbook|android(?!.*mobile)/i.test(ua)) device = 'tablet';
  else if (/mobi|iphone|ipod|android|blackberry|opera mini|windows phone/i.test(ua)) device = 'mobile';

  return {
    device,
    browser: BROWSERS.find(([, pattern]) => pattern.test(ua))?.[0] ?? 'Other',
    os: SYSTEMS.find(([, pattern]) => pattern.test(ua))?.[0] ?? 'Other',
  };
}

/* --------------------------------------------- tracking --------------------------------------------- */

async function startSession({ visitorKey, path, now, userAgent, qs, ref, siteHost, headers }) {
  const [source, medium, referrerHost] = classifySource({ qs, ref, siteHost });
  const [country, city] = geoFrom(headers);

  return VisitSession.create({
    sessionKey: newKey(),
    visitorKey,
    source,
    medium,
    referrerHost,
    landingPath: path,
    currentPath: path,
    ...parseUserAgent(userAgent),
    country,
    city,
    pageViews: 1,
    startedAt: now,
    lastSeenAt: now,
  });
}

/**
 * Records a page view. body: { path, qs, ref, title, visitor, session } (keys are the 32-hex strings
 * returned by the previous call). @returns {{ status: 'ok'|'ignored', visitor?: string, session?: string }}
 */
export async function trackPageView({ body = {}, userAgent, origin, headers = {} }) {
  const ua = String(userAgent ?? '');
  if (shouldIgnore(ua)) return { status: 'ignored' };

  const path = normalisePath(body.path);
  if (path === null) return { status: 'ignored' };

  const title = text(body.title, 400).replace(/<[^>]*>/g, '').trim().slice(0, 160);
  const now = new Date();
  const visitorKey = validKey(body.visitor) ?? newKey();
  const sessionKey = validKey(body.session);

  // A session idle for longer than the window is over: the find fails and a new one starts.
  let session = sessionKey
    ? await VisitSession.findOneAndUpdate(
        { sessionKey, visitorKey, lastSeenAt: { $gte: new Date(now.getTime() - SESSION_MS) } },
        { $inc: { pageViews: 1 }, $set: { currentPath: path, lastSeenAt: now } },
        { returnDocument: 'after' }
      )
    : null;

  if (!session) {
    const siteHost = hostOf(origin) || hostOf(env.storefrontUrl);
    session = await startSession({
      visitorKey,
      path,
      now,
      userAgent: ua,
      qs: text(body.qs, 1000),
      ref: text(body.ref, 1000),
      siteHost,
      headers,
    });
  }

  await PageView.create({ visitSession: session._id, visitorKey, path, title: title || null, createdAt: now });

  return { status: 'ok', visitor: visitorKey, session: session.sessionKey };
}

/** Heartbeat: keeps the visitor "live". 'missing' tells the script to send a page view instead. */
export async function ping({ body = {}, userAgent }) {
  if (shouldIgnore(String(userAgent ?? ''))) return { status: 'ignored' };

  const visitorKey = validKey(body.visitor);
  const sessionKey = validKey(body.session);
  if (!visitorKey || !sessionKey) return { status: 'missing' };

  const result = await VisitSession.updateOne({ sessionKey, visitorKey }, { $set: { lastSeenAt: new Date() } });
  return { status: result.matchedCount ? 'ok' : 'missing' };
}

/** Deletes old page-view rows. Session rows stay, so lifetime totals never drop. Port of visitors:prune. */
export async function pruneVisitorData({ days = 180 } = {}) {
  const keepDays = Math.max(30, Number(days) || 180);
  const cutoff = new Date(Date.now() - keepDays * DAY_MS);
  let total = 0;

  for (;;) {
    // eslint-disable-next-line no-await-in-loop
    const batch = await PageView.find({ createdAt: { $lt: cutoff } }).select('_id').limit(5000).lean();
    if (!batch.length) break;

    // eslint-disable-next-line no-await-in-loop
    const { deletedCount } = await PageView.deleteMany({ _id: { $in: batch.map((row) => row._id) } });
    total += deletedCount;
  }

  console.log(`Pruned ${total} page-view rows older than ${keepDays} days.`);
  return total;
}