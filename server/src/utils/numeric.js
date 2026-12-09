/** PHP is_numeric() for JSON values: finite numbers and numeric strings. */
export const isNumeric = (v) =>
  (typeof v === 'number' && Number.isFinite(v)) || (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)));