import { ApiError } from '../../utils/ApiError.js';

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const dhakaDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }); // formats as YYYY-MM-DD

/** Today in Dhaka as YYYY-MM-DD. */
export const todayYmd = () => dhakaDay.format(new Date());

/** A Date as its Dhaka day, YYYY-MM-DD (or null). */
export const toDay = (date) => (date ? dhakaDay.format(date) : null);

/**
 * A YYYY-MM-DD day as the start of that day in Dhaka (UTC+6, no daylight saving).
 * Rejects malformed, impossible (2026-02-31) and future dates.
 */
export function parseDay(value, label = 'The date') {
  const day = typeof value === 'string' ? value.trim() : '';
  const date = DAY_RE.test(day) ? new Date(`${day}T00:00:00+06:00`) : null;

  if (!date || Number.isNaN(date.getTime()) || dhakaDay.format(date) !== day) {
    throw new ApiError(422, `${label} is not a valid date.`);
  }
  if (day > todayYmd()) throw new ApiError(422, `${label} cannot be in the future.`);

  return date;
}