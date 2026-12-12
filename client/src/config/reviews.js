export const MAX_REVIEW_PHOTOS = 5;
export const REVIEW_NAME_MAX = 100;
export const REVIEW_TITLE_MAX = 150;
export const REVIEW_BODY_MAX = 2000;

export const RATING_LABELS = { 1: 'Poor', 2: 'Fair', 3: 'Good', 4: 'Very good', 5: 'Excellent' };

/** Tabs of the Reviews page. `pending` is the default view, as in Laravel. */
export const REVIEW_TABS = [
  { key: 'pending', label: 'Pending', color: 'amber' },
  { key: 'approved', label: 'Published', color: 'green' },
  { key: 'all', label: 'All' },
];

export const DEFAULT_REVIEW_TAB = 'pending';

export const REVIEW_RATING_FILTER = [
  { value: '', label: 'Any rating' },
  ...[5, 4, 3, 2, 1].map((stars) => ({ value: String(stars), label: `${stars} star${stars === 1 ? '' : 's'}` })),
];

export const REVIEW_SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'highest', label: 'Highest rating' },
  { value: 'lowest', label: 'Lowest rating' },
];
