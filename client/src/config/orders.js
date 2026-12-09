/** Mirrors server/src/config/orderStatus.js (labels and colours) plus the filter option lists. */
export const ORDER_STATUSES = [
  { key: 'pending', label: 'Pending', color: 'amber' },
  { key: 'scheduled', label: 'Scheduled', color: 'sky' },
  { key: 'on_hold', label: 'On hold', color: 'slate' },
  { key: 'processing', label: 'Processing', color: 'blue' },
  { key: 'shipped', label: 'Shipped', color: 'indigo' },
  { key: 'assigned_for_delivery', label: 'Assigned for delivery', color: 'purple' },
  { key: 'delivered', label: 'Delivered', color: 'green' },
  { key: 'returning', label: 'Returning', color: 'orange' },
  { key: 'returned', label: 'Returned', color: 'rose' },
  { key: 'cancelled', label: 'Cancelled', color: 'red' },
  { key: 'lost', label: 'Lost / damaged', color: 'red' },
];

export const STATUS_BY_KEY = Object.fromEntries(ORDER_STATUSES.map((status) => [status.key, status]));

/** Statuses from which the first move into Processing records who confirmed the order. */
export const CONFIRMABLE_FROM = ['pending', 'on_hold', 'scheduled'];

export const PAYMENT_STATUS_COLORS = { paid: 'green', unpaid: 'amber', refunded: 'rose' };

const any = (label) => ({ value: '', label });

export const METHOD_OPTIONS = [
  any('All methods'),
  { value: 'cod', label: 'Cash on delivery' },
  { value: 'bkash', label: 'bKash' },
  { value: 'nagad', label: 'Nagad' },
  { value: 'card', label: 'Card' },
];

export const COURIER_OPTIONS = [
  any('All couriers'),
  { value: 'steadfast', label: 'Steadfast' },
  { value: 'carrybee', label: 'Carrybee' },
  { value: 'direct', label: 'Direct delivery' },
];

export const CHANNEL_OPTIONS = [
  any('All channels'),
  { value: 'online_store', label: 'Online store' },
  { value: 'facebook_shop', label: 'Facebook shop' },
  { value: 'manual', label: 'Manual order' },
];

export const VALUE_OPTIONS = [
  any('Any value'),
  { value: 'lt500', label: 'Under ৳500' },
  { value: '500-1000', label: '৳500 – ৳1,000' },
  { value: '1000-5000', label: '৳1,000 – ৳5,000' },
  { value: 'gt5000', label: 'Over ৳5,000' },
];

export const CONFIRMATION_OPTIONS = [any('Any'), { value: 'none', label: 'Not confirmed yet' }];

export const SORT_OPTIONS = [
  { value: 'createdAt:desc', label: 'Newest first' },
  { value: 'createdAt:asc', label: 'Oldest first' },
  { value: 'total:desc', label: 'Highest value' },
  { value: 'total:asc', label: 'Lowest value' },
  { value: 'status:asc', label: 'Status (A–Z)' },
];

export const PAGE_SIZES = [20, 50, 100];

/** Items can only be edited in these statuses, and only while no courier is booked. */
export const EDITABLE_ITEM_STATUSES = ['pending', 'scheduled', 'on_hold', 'processing'];

/** A booked Carrybee parcel may be cancelled while the order is in one of these statuses... */
export const CARRYBEE_CANCELLABLE_STATUSES = ['processing', 'shipped', 'assigned_for_delivery'];

/** ...and the courier status (lowercase, hyphenated) is not a final one. */
export const CARRYBEE_FINAL_COURIER_STATUSES = [
  'delivered',
  'partial-delivery',
  'returned',
  'returned-at-sorting',
  'returned-in-transit',
  'returned-to-merchant',
  'paid-return',
  'exchange',
  'paid',
];

const labelOf = (options, value) => options.find((option) => option.value === value)?.label ?? value;

export const methodName = (value) => (value ? labelOf(METHOD_OPTIONS, value) : '—');
export const channelName = (value) => labelOf(CHANNEL_OPTIONS, value);
export const courierName = (value) => labelOf(COURIER_OPTIONS, value);
export const valueRangeName = (value) => labelOf(VALUE_OPTIONS, value);