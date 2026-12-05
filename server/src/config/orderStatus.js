/**
 * Order statuses and courier rules, ported from Laravel's Order model.
 * Single source of truth for every dropdown, filter and transition guard.
 *
 * courierAuto = a courier sync may set this status automatically.
 * 'pending' is excluded on purpose: couriers use "pending" to mean "not yet
 * delivered", which is not our internal "not yet booked" pending.
 */
export const STATUS_META = {
  pending: { label: 'Pending', color: 'amber', courierAuto: false },
  scheduled: { label: 'Scheduled', color: 'sky', courierAuto: false },
  on_hold: { label: 'On Hold', color: 'slate', courierAuto: true },
  processing: { label: 'Processing', color: 'blue', courierAuto: false },
  shipped: { label: 'Shipped', color: 'indigo', courierAuto: true },
  assigned_for_delivery: { label: 'Assigned for Delivery', color: 'purple', courierAuto: true },
  delivered: { label: 'Delivered', color: 'green', courierAuto: true },
  returning: { label: 'Returning', color: 'orange', courierAuto: true },
  returned: { label: 'Returned', color: 'rose', courierAuto: true },
  cancelled: { label: 'Cancelled', color: 'red', courierAuto: false },
  lost: { label: 'Lost / Damaged', color: 'red', courierAuto: false },
};

/** Statuses in pipeline order. */
export const STATUS_FLOW = Object.keys(STATUS_META);

export const PAYMENT_STATUSES = ['unpaid', 'paid', 'refunded'];
export const PAYMENT_METHODS = ['cod', 'bkash', 'nagad', 'card'];
export const SALES_CHANNELS = ['online_store', 'facebook_shop', 'manual'];

/** Delivered by our own team: no courier is booked. */
export const DELIVERY_DIRECT = 'direct';

/** Statuses that count as "confirming" when a person moves the order to Processing. */
export const CONFIRMABLE_FROM = ['pending', 'on_hold', 'scheduled'];

/**
 * Progress order for courier-driven statuses. A courier event may only move an
 * order to a HIGHER rank, so a late "received at warehouse" message can never
 * drag a returning parcel back to shipped.
 */
export const COURIER_STATUS_RANK = {
  pending: 0,
  processing: 1,
  shipped: 2,
  assigned_for_delivery: 3,
  returning: 4,
  returned: 5,
  delivered: 5,
};

/** Statuses a courier event is allowed to change. Everything else is manual/final. */
export const COURIER_MUTABLE_STATUSES = ['pending', 'processing', 'shipped', 'assigned_for_delivery', 'returning'];

/**
 * Carrybee event / transfer_status (normalised: no "order." prefix, hyphenated,
 * lowercase) => internal status. Events not listed never move the order status.
 */
export const CARRYBEE_STATUS_MAP = {
  picked: 'shipped',
  'at-the-sorting-hub': 'shipped',
  'on-the-way-to-central-warehouse': 'shipped',
  'at-central-warehouse': 'shipped',
  'in-transit': 'shipped',
  'received-at-last-mile-hub': 'shipped',
  'assigned-for-delivery': 'assigned_for_delivery',
  delivered: 'delivered',
  'partial-delivery': 'delivered',
  returned: 'returning',
  'returned-at-sorting': 'returning',
  'returned-in-transit': 'returning',
  'returned-to-merchant': 'returned',
  'paid-return': 'returned',
};

export const statusLabel = (status) =>
  STATUS_META[status]?.label ?? String(status ?? '').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

export const statusColor = (status) => STATUS_META[status]?.color ?? 'gray';

/** "order.in-transit" or "In Transit" => internal status, or null (leave the order alone). */
export function resolveCarrybeeStatus(value) {
  let key = String(value ?? '').trim().toLowerCase();
  if (!key) return null;
  key = key.replace(/^order\./, '');
  key = key.replace(/[\s_]+/g, '-').replace(/^-+|-+$/g, '');
  return CARRYBEE_STATUS_MAP[key] ?? null;
}

/**
 * The single guard for every courier-driven status change (webhook, manual sync,
 * bulk sync). Returns the status to apply, or null to leave the order alone.
 * Requires a booked parcel, never touches manual/final statuses, forward-only.
 */
export function courierTransitionTo(order, resolved) {
  if (!resolved || !order.courier || !order.consignmentId) return null;
  if (!COURIER_MUTABLE_STATUSES.includes(order.status)) return null;

  const newRank = COURIER_STATUS_RANK[resolved];
  if (newRank === undefined) return null;

  const currentRank = COURIER_STATUS_RANK[order.status] ?? 0;
  return newRank > currentRank ? resolved : null;
}

export const isDirectDelivery = (order) => order.deliveryMethod === DELIVERY_DIRECT;

/**
 * How the courier column reads in lists:
 *  booked   - a courier parcel exists
 *  direct   - explicitly Direct Delivery
 *  unbooked - still open and needs a courier / direct decision
 *  none     - finished or cancelled with no courier
 */
export function courierState(order) {
  if (order.courier) return 'booked';
  if (isDirectDelivery(order)) return 'direct';
  return ['pending', 'scheduled', 'on_hold', 'processing'].includes(order.status) ? 'unbooked' : 'none';
}

/** Amber "needs booking" row: pending COD with no courier and no direct delivery. */
export const needsAttention = (order) =>
  order.status === 'pending' && order.paymentMethod === 'cod' && !order.courier && !isDirectDelivery(order);

export const salesChannelLabel = (channel) =>
  ({ facebook_shop: 'Facebook Shop', manual: 'Manual Order' })[channel] ?? 'Online Store';