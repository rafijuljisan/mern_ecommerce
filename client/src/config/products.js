const any = (label) => ({ value: '', label });

export const PRODUCT_STATUSES = [
  { value: 'published', label: 'Published', color: 'green' },
  { value: 'draft', label: 'Draft', color: 'amber' },
  { value: 'archived', label: 'Archived', color: 'slate' },
];

export const STATUS_BY_VALUE = Object.fromEntries(PRODUCT_STATUSES.map((status) => [status.value, status]));

export const STOCK_OPTIONS = [
  any('All stock'),
  { value: 'in', label: 'In stock' },
  { value: 'low', label: 'Low stock' },
  { value: 'out', label: 'Out of stock' },
];

export const VISIBILITY_OPTIONS = [any('Any visibility'), { value: 'true', label: 'Visible' }, { value: 'false', label: 'Hidden' }];

export const FEATURED_OPTIONS = [any('Any'), { value: 'true', label: 'Featured only' }, { value: 'false', label: 'Not featured' }];

/** Mirrors stockState() on the server. */
export const STOCK_STATES = {
  in_stock: { label: 'In stock', color: 'green' },
  low: { label: 'Low', color: 'amber' },
  out: { label: 'Out', color: 'red' },
  untracked: { label: 'Not tracked', color: 'slate' },
};

export const MAX_IMAGES = 20;