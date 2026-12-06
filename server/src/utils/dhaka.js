const formatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Dhaka',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Today's calendar date in Dhaka as YYYY-MM-DD. */
export const dhakaToday = (date = new Date()) => formatter.format(date);

/** Valid YYYY-MM-DD or null, so tampered URL values never throw (port of Order::cleanDate). */
export function cleanDate(value) {
  const text = String(value ?? '').trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return null;

  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(y, m - 1, d));
  const valid = date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
  return valid ? text : null;
}

/**
 * Inclusive Dhaka calendar days (YYYY-MM-DD) as exact start/end-of-day instants.
 * Dhaka is UTC+6 with no daylight saving. Either bound may be null (open-ended).
 */
export function dhakaBounds(start, end) {
  const s = cleanDate(start);
  const e = cleanDate(end);
  return {
    from: s ? new Date(`${s}T00:00:00.000+06:00`) : null,
    to: e ? new Date(`${e}T23:59:59.999+06:00`) : null,
  };
}

const HAS_ZONE = /(Z|[+-]\d{2}:?\d{2})$/i;

/**
 * Parses what the mobile app sends. A string without a time zone ("2026-12-10 10:00") means
 * Dhaka time, exactly like Carbon::parse() with the app's Asia/Dhaka time zone. Returns null if invalid.
 */
export function parseDhakaDate(value) {
  const text = String(value ?? '').trim();
  if (!text) return null;

  if (HAS_ZONE.test(text)) {
    const date = new Date(text);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  const match = /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2})(?::(\d{2}))?)?$/.exec(text);
  if (!match || !cleanDate(match[1])) return null;

  const date = new Date(`${match[1]}T${match[2] ?? '00:00'}:${match[3] ?? '00'}+06:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "10 Dec 2026, 03:15 PM" in Dhaka time (Carbon format 'd M Y, h:i A'). */
export function formatDhaka(date) {
  const d = new Date(new Date(date).getTime() + 6 * 3600_000); // shift, then read as UTC
  const pad = (n) => String(n).padStart(2, '0');
  const hours = d.getUTCHours();
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${pad(d.getUTCDate())} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${pad(h12)}:${pad(d.getUTCMinutes())} ${hours < 12 ? 'AM' : 'PM'}`;
}
