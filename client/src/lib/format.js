const moneyFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const integerFormat = new Intl.NumberFormat('en-US');
const compactFormat = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });

const dateTimeFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Dhaka',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

const timeFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Dhaka',
  hour: 'numeric',
  minute: '2-digit',
});

export const formatMoney = (value) => `৳${moneyFormat.format(Number(value) || 0)}`;
export const formatNumber = (value) => integerFormat.format(Number(value) || 0);
export const formatCompact = (value) => compactFormat.format(Number(value) || 0);

/** All admin dates are shown in Dhaka time, like the Laravel panel. */
export const formatDateTime = (iso) => (iso ? dateTimeFormat.format(new Date(iso)) : '—');
export const formatTime = (value) => (value ? timeFormat.format(new Date(value)) : '');

export const titleCase = (text) =>
  String(text ?? '')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());

/** "cod" => "COD", "bkash" => "Bkash", null => "Other". */
export const methodLabel = (method) => (method === 'cod' ? 'COD' : titleCase(method || 'other'));

/** Short relative time: now, 5m, 3h, 2d, 4mo, 1y. */
export function timeAgo(iso) {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return 'now';

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;

  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d`;

  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo`;

  return `${Math.floor(days / 365)}y`;
}
