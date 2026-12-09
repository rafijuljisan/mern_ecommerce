/** Mirrors COURIERS in server/src/models/ShippingZone.js. An empty value means "no suggestion". */
export const COURIER_OPTIONS = [
  { value: '', label: 'No suggestion' },
  { value: 'steadfast', label: 'Steadfast' },
  { value: 'pathao', label: 'Pathao' },
  { value: 'redx', label: 'RedX' },
  { value: 'carrybee', label: 'Carrybee' },
];

export const COURIER_LABELS = Object.fromEntries(COURIER_OPTIONS.filter((c) => c.value).map((c) => [c.value, c.label]));