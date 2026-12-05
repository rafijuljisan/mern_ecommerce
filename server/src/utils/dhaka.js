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
