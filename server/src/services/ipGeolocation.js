import net from 'node:net';
import { cacheGet, cacheSet } from '../utils/memoryCache.js';

/**
 * Free ip-api.com endpoint (HTTP only, 45 requests/minute). For HTTPS / commercial use buy their
 * Pro plan and switch this URL to https://pro.ip-api.com/json/ with a ?key=... query parameter.
 */
const ENDPOINT = 'http://ip-api.com/json/';
const FIELDS = 'status,message,country,countryCode,regionName,city,lat,lon,isp,mobile,proxy,hosting,query';
const DAY_MS = 86_400_000;

/** Express reports IPv4 clients on dual-stack sockets as ::ffff:1.2.3.4. */
const cleanIp = (raw) => String(raw ?? '').trim().replace(/^::ffff:/i, '');

/** filter_var(..., FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE). */
function isPublicIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    if (a === 0 || a === 10 || a === 127 || a >= 240) return false;
    if (a === 169 && b === 254) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
    return true;
  }
  const v6 = ip.toLowerCase();
  if (v6 === '::' || v6 === '::1') return false;
  return !(/^f[cd]/.test(v6) || /^fe[89ab]/.test(v6)); // unique-local fc00::/7, link-local fe80::/10
}

/** A recent failure (rate limit, timeout) is remembered briefly so it is not retried on every tap. */
function fail(message, ip = null) {
  const result = { status: 'fail', message };
  if (ip) cacheSet(`ip-geo:${ip}:fail`, result, 60_000);
  return result;
}

/** @returns {Promise<object>} { status: 'success', ... } or { status: 'fail', message } */
export async function lookup(rawIp) {
  const ip = cleanIp(rawIp);

  if (!net.isIP(ip)) return fail('Invalid IP address.');
  if (!isPublicIp(ip)) {
    return fail('This is a private/local IP, so it has no location. Check the server proxy settings (trust proxy).');
  }

  const key = `ip-geo:${ip}`;
  const cached = cacheGet(key) ?? cacheGet(`${key}:fail`);
  if (cached) return cached;

  let response;
  try {
    response = await fetch(`${ENDPOINT}${ip}?fields=${FIELDS}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(5000),
    });
  } catch (err) {
    console.warn('IP geolocation request failed:', err.message);
    return fail('Could not reach the IP lookup service.', ip);
  }

  if (response.status === 429) return fail('Lookup rate limit reached (45/min). Try again in a minute.', ip);
  if (!response.ok) return fail(`IP lookup service returned an error (${response.status}).`, ip);

  const data = (await response.json().catch(() => null)) ?? {};
  if (data.status !== 'success') return fail(String(data.message ?? 'Lookup failed.'));

  return cacheSet(key, data, 30 * DAY_MS);
}

const normalize = (text) =>
  String(text ?? '')
    .toLowerCase()
    .replace(/\b(division|district|city)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Compares the IP's area with the order's address text (port of IpGeolocationService::compare()). */
export function compare(geo, order) {
  const notes = [];
  const address = normalize([order.city, order.shippingAddress, order.postalCode].filter(Boolean).join(' '));
  const places = [normalize(geo.city), normalize(geo.regionName)].filter(Boolean);
  const matched = places.some((place) => address.includes(place));

  const isProxy = Boolean(geo.proxy);
  const isHosted = Boolean(geo.hosting);
  const isMobile = Boolean(geo.mobile);

  if (isProxy) notes.push('This IP is a known VPN/proxy.');
  if (isHosted) notes.push('This IP belongs to a data center/hosting provider, not a home or mobile connection.');
  if (isMobile) notes.push('Mobile network: carriers often route traffic through Dhaka, so the location is unreliable.');

  let level;
  let label;

  if (isProxy || isHosted) {
    level = 'suspicious';
    label = 'VPN / proxy / data-center IP';
  } else if ((geo.countryCode ?? '') !== 'BD') {
    level = 'mismatch';
    label = 'IP is outside Bangladesh';
    notes.push(`IP country: ${geo.country ?? 'unknown'}.`);
  } else if (!/[a-z]/.test(address)) {
    level = 'unknown';
    label = "Can't compare automatically";
    notes.push('The order address has no English text. Compare it with the map by eye.');
  } else if (matched) {
    level = 'match';
    label = 'IP area matches the order address';
  } else if (isMobile) {
    level = 'unreliable';
    label = 'Mobile network: location not reliable';
  } else {
    level = 'mismatch';
    label = 'IP area does not match the order address';
    notes.push(`IP area: ${`${geo.city ?? ''}, ${geo.regionName ?? ''}`.replace(/^[, ]+|[, ]+$/g, '')}.`);
  }

  const lat = Number(geo.lat ?? 0);
  const lon = Number(geo.lon ?? 0);

  return {
    level,
    label,
    notes,
    mapUrl: `https://www.openstreetmap.org/?mlat=${lat.toFixed(5)}&mlon=${lon.toFixed(5)}#map=12/${lat.toFixed(5)}/${lon.toFixed(5)}`,
  };
}