/** Filters of the Stock Incidents page. They all live in the URL. */
export const INCIDENT_FILTER_KEYS = ['search', 'type', 'status', 'claim', 'from', 'to'];

export const INCIDENT_STATUS = {
  posted: { label: 'Posted', pill: 'bg-green-100 text-green-800 ring-green-600/20' },
  reversed: { label: 'Reversed', pill: 'bg-slate-200 text-slate-600 ring-slate-500/20' },
};

export const CLAIM_STATUS = {
  none: { label: 'No claim', pill: 'bg-slate-100 text-slate-600 ring-slate-500/20' },
  filed: { label: 'Filed', pill: 'bg-amber-100 text-amber-800 ring-amber-600/20' },
  partial: { label: 'Partly paid', pill: 'bg-amber-100 text-amber-800 ring-amber-600/20' },
  paid: { label: 'Paid', pill: 'bg-green-100 text-green-800 ring-green-600/20' },
  rejected: { label: 'Rejected', pill: 'bg-slate-200 text-slate-600 ring-slate-500/20' },
};

/** The form opens with this type preselected for each mode. */
export const DEFAULT_TYPE = { order: 'courier_lost', stock: 'internal_damaged' };

export const inputClass =
  'h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary-500 focus:outline-none focus:ring-4 focus:ring-primary-500/15 disabled:bg-slate-50';

/** One-time token per form: makes a double click or a retry harmless on the server. */
export const makeToken = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;