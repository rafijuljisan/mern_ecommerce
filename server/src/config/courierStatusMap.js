/**
 * Port of Laravel's config/courier_status_map.php plus Order::resolveCourierStatus() and
 * Order::resolveSteadfastTracking(). 'pending' is intentionally absent: Steadfast uses it for
 * "not yet delivered", which is not our internal "not yet booked" pending.
 */
const STATUS_PATTERNS = {
  assigned_for_delivery: [/out[\s_-]*for[\s_-]*delivery/i, /assigned[\s_-]*(to)?[\s_-]*(rider|delivery)?/i, /in[\s_-]*transit/i, /on[\s_-]*the[\s_-]*way/i],
  delivered: [/delivered/i, /success(ful)?/i, /completed/i],
  // 'partial' stays here: returning is checked before delivered, so "partial_delivered" resolves to returning.
  returning: [/return.*(process|transit|initiated)/i, /returning/i, /partial/i, /cancel/i],
  returned: [/returned/i, /return.*(complete|delivered)/i, /return[\s_-]*received/i],
  on_hold: [/hold/i, /exception/i, /delay(ed)?/i],
  cancelled: [],
};

/** Final/specific states are checked before general ones ("returned" before "returning"). */
const PRIORITY = ['returned', 'returning', 'delivered', 'assigned_for_delivery', 'on_hold', 'cancelled'];

const STEADFAST_TRACKING = {
  returned: [
    /returned[\s_-]*(back)?[\s_-]*to[\s_-]*(merchant|sender|you)/i,
    /handed[\s_-]*over[\s_-]*to[\s_-]*(merchant|sender)/i,
    /return.*(received|delivered)[\s_-]*(by|to)[\s_-]*(merchant|sender)/i,
  ],
  returning: [/listed[\s_-]*for[\s_-]*revers/i, /revers(ed|e)[\s_-]*back/i, /partially[\s_-]*cancel/i, /cancelled[\s_-]*by[\s_-]*rider/i, /return.*(initiated|process|transit)/i],
  assigned_for_delivery: [/assigned[\s_-]*to[\s_-]*rider/i],
  shipped: [/sent[\s_-]*to/i, /received[\s_-]*at/i, /dispatch/i],
};
const TRACKING_PRIORITY = ['returned', 'returning', 'assigned_for_delivery', 'shipped'];

/** Raw courier status text => internal status, or null (leave the order alone). */
export function resolveCourierStatus(raw) {
  if (!raw) return null;
  const text = String(raw);

  // "*_approval_pending" is only the rider's word until the accounts team confirms it.
  if (/approval_pending/i.test(text)) return null;

  return PRIORITY.find((status) => STATUS_PATTERNS[status].some((pattern) => pattern.test(text))) ?? null;
}

/** One Steadfast tracking message ("Assigned to rider.") => internal status. Rider notes are ignored. */
export function resolveSteadfastTracking(message) {
  const text = String(message ?? '').trim();
  if (text === '' || /^rider\s*note/i.test(text)) return null;

  return TRACKING_PRIORITY.find((status) => STEADFAST_TRACKING[status].some((pattern) => pattern.test(text))) ?? null;
}