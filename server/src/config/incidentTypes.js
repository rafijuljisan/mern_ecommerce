/**
 * Port of config('finance.incident_types').
 *   kind 'order' - a parcel that already left the warehouse: write-off only, stock is not touched
 *   kind 'stock' - goods still on our shelf: the units are taken off stock
 *   claimable    - compensation can be claimed from the courier
 */
export const INCIDENT_TYPES = {
  courier_lost: { label: 'Lost by courier', kind: 'order', claimable: true },
  courier_damaged: { label: 'Damaged by courier', kind: 'order', claimable: true },
  internal_lost: { label: 'Lost by us', kind: 'stock', claimable: false },
  internal_damaged: { label: 'Damaged by us', kind: 'stock', claimable: false },
  sample: { label: 'Free sample', kind: 'stock', claimable: false },
};

export const INCIDENT_TYPE_KEYS = Object.keys(INCIDENT_TYPES);
export const INCIDENT_STATUSES = ['posted', 'reversed'];
export const CLAIM_STATUSES = ['none', 'filed', 'partial', 'paid', 'rejected'];

/** Order statuses in which a booked parcel can still be reported lost / damaged. */
export const REPORTABLE_ORDER_STATUSES = ['processing', 'shipped', 'assigned_for_delivery', 'returning', 'delivered'];

export const typeLabel = (type) =>
  INCIDENT_TYPES[type]?.label ?? String(type ?? '').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

/** A claim needs a posted order incident of a claimable type, on a parcel that a courier carried. */
export const isClaimable = (incident) =>
  incident.status === 'posted' &&
  Boolean(incident.order) &&
  Boolean(incident.courier) &&
  Boolean(INCIDENT_TYPES[incident.type]?.claimable);