/** Customer-facing order tracking: lookup rules, progress steps, status tones and labels. */

export const LOOKUP_MIN_LENGTH = 3;
export const LOOKUP_MAX_LENGTH = 40;

const BENGALI_DIGITS = '০১২৩৪৫৬৭৮৯';

/** Trims the input and turns Bengali digits into 0-9, so "০১৭১২৩৪৫৬৭৮" finds the same order as "01712345678". */
export const cleanLookup = (value) =>
  String(value ?? '')
    .trim()
    .replace(/[০-৯]/g, (digit) => String(BENGALI_DIGITS.indexOf(digit)));

/** Same rule as the server: 10-14 digits (spaces, dashes and + are ignored) means a phone number; order numbers contain letters. */
export const looksLikePhone = (value) => /^[0-9]{10,14}$/.test(String(value).replace(/[\s\-+]/g, ''));

/** Steps of a normal order journey, left to right. */
export const TRACK_STEPS = ['Placed', 'Processing', 'Shipped', 'Delivered'];

/** Where each order status sits on the progress bar (an index into TRACK_STEPS). */
const STEP_OF_STATUS = {
  pending: 0,
  scheduled: 0,
  on_hold: 0,
  processing: 1,
  shipped: 2,
  assigned_for_delivery: 2,
  delivered: 3,
};

/** Index of the step an order has reached, or null when its status is outside the normal journey (see STATUS_NOTICES). */
export const stepOfStatus = (status) => STEP_OF_STATUS[status] ?? null;

/** Statuses that leave the normal journey: a message replaces the progress bar. */
export const STATUS_NOTICES = {
  cancelled: { tone: 'danger', text: 'This order was cancelled.' },
  returning: { tone: 'warn', text: 'Your parcel is on its way back to us.' },
  returned: { tone: 'warn', text: 'This parcel was returned to us.' },
  lost: { tone: 'danger', text: 'There was a problem with this parcel. Please contact us and we will help.' },
};

const STATUS_TONE = {
  delivered: 'success',
  cancelled: 'danger',
  lost: 'danger',
  returning: 'warn',
  returned: 'warn',
  on_hold: 'warn',
};

/** accent | success | warn | danger */
export const statusTone = (status) => STATUS_TONE[status] ?? 'accent';

/** Classes per tone, written out in full so Tailwind generates them. */
export const TONE_CLASSES = {
  accent: 'bg-accent-100 text-accent-ink',
  success: 'bg-success/10 text-success',
  warn: 'bg-warn/10 text-warn',
  danger: 'bg-danger/10 text-danger',
};

const capitalize = (text) => String(text).replace(/_/g, ' ').replace(/^./, (char) => char.toUpperCase());

const PAYMENT_METHOD_LABELS = { cod: 'Cash on delivery', bkash: 'bKash', nagad: 'Nagad', card: 'Card' };
const PAYMENT_STATUS_LABELS = { unpaid: 'Unpaid', paid: 'Paid', refunded: 'Refunded' };

export const paymentMethodLabel = (method) => PAYMENT_METHOD_LABELS[method] ?? (method ? capitalize(method) : 'N/A');
export const paymentStatusLabel = (status) => PAYMENT_STATUS_LABELS[status] ?? (status ? capitalize(status) : '');
export const courierLabel = (courier) => (courier ? capitalize(courier) : null);