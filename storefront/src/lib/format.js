const wholeFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const decimalFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** "৳1,250" for whole amounts, "৳1,250.50" when there are paisa. */
export const createMoneyFormatter = (symbol = '৳') => (value) => {
  const amount = Number(value) || 0;
  return `${symbol}${Number.isInteger(amount) ? wholeFormat.format(amount) : decimalFormat.format(amount)}`;
};

export const formatNumber = (value) => wholeFormat.format(Number(value) || 0);

// Dates are shown in the store's own time zone, so every customer reads the same time the admin sees.
const TIME_ZONE = 'Asia/Dhaka';
const dateFormat = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: TIME_ZONE });
const dateTimeFormat = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
  timeZone: TIME_ZONE,
});

const toDate = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

/** "13 Dec 2026". Empty string when the value is missing or not a date. */
export const formatDate = (value) => {
  const date = toDate(value);
  return date ? dateFormat.format(date) : '';
};

/** "13 Dec 2026, 5:04 pm". Empty string when the value is missing or not a date. */
export const formatDateTime = (value) => {
  const date = toDate(value);
  return date ? dateTimeFormat.format(date) : '';
};