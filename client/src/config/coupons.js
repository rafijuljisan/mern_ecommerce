export const COUPON_TYPES = [
  { value: 'fixed', label: 'Fixed amount (৳)' },
  { value: 'percent', label: 'Percentage (%)' },
];

export const COUPON_TYPE_FILTER = [
  { value: '', label: 'All types' },
  { value: 'fixed', label: 'Fixed' },
  { value: 'percent', label: 'Percent' },
];

export const COUPON_STATUS_FILTER = [
  { value: '', label: 'Any status' },
  { value: 'true', label: 'Active' },
  { value: 'false', label: 'Inactive' },
];

// en-CA formats dates as YYYY-MM-DD, the same shape as Coupon.expiresOn.
const dhakaDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit' });
const dayFormat = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' });

export const todayInDhaka = () => dhakaDay.format(new Date());

/** "2026-12-31" => "Dec 31, 2026". The value is a calendar day, so no time zone shift is applied. */
export const formatDay = (day) => (day ? dayFormat.format(new Date(`${day}T00:00:00Z`)) : '—');

/** Same rule as the server: a coupon is valid through the end of `expiresOn` (Dhaka time). */
export const isExpired = (coupon) => Boolean(coupon.expiresOn) && todayInDhaka() > coupon.expiresOn;