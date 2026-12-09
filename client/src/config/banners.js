export const BANNER_TYPES = [
  { value: 'slider', label: 'Slider (main)' },
  { value: 'side', label: 'Side banner' },
];

export const BANNER_TYPE_LABELS = Object.fromEntries(BANNER_TYPES.map((type) => [type.value, type.label]));

export const MAX_BANNER_MB = 3;