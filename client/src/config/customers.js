export const CUSTOMER_TYPES = [
  { value: 'all', label: 'All customers' },
  { value: 'registered', label: 'Registered' },
  { value: 'guest', label: 'Guests' },
];

export const CUSTOMER_SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'name', label: 'Name (A–Z)' },
];

export const ADDRESS_LABELS = ['Home', 'Work', 'Other'];

/** Loose client-side check; the server normalises and has the final say. */
const BD_PHONE_RE = /^(?:\+?88)?01[3-9]\d{8}$/;
export const isBdPhone = (value) => BD_PHONE_RE.test(String(value ?? '').replace(/[\s-]/g, ''));

/** Same comparison the server uses to group order addresses (case and spacing ignored). */
export const addressKey = (address, city) =>
  `${String(address ?? '').trim().toLowerCase()}|${String(city ?? '').trim().toLowerCase()}`;