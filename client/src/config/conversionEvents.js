/** Filters of the Tracking Events page. They all live in the URL. */
export const EVENT_FILTER_KEYS = ['search', 'status', 'platform', 'eventName', 'from', 'to'];

export const EVENT_STATUS = {
  sent: { label: 'Sent', pill: 'bg-green-100 text-green-800 ring-green-600/20', dot: 'bg-green-500' },
  pending: { label: 'Pending', pill: 'bg-amber-100 text-amber-800 ring-amber-600/20', dot: 'bg-amber-500' },
  failed: { label: 'Failed', pill: 'bg-red-100 text-red-800 ring-red-600/20', dot: 'bg-red-500' },
};

export const EVENT_PLATFORMS = {
  facebook: { label: 'Facebook', badge: 'bg-blue-100 text-blue-700' },
  tiktok: { label: 'TikTok', badge: 'bg-slate-900 text-white' },
};

/** Only these can be re-queued (the server also skips any that are still being delivered). */
export const isResendable = (event) => event.status === 'failed' || event.status === 'pending';