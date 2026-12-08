/** Laravel's Str::limit(): cut to `max` characters (not bytes), trim the cut end, then append `end`. */
export function limitText(text, max, end = '…') {
  const chars = Array.from(String(text ?? ''));
  return chars.length <= max ? chars.join('') : `${chars.slice(0, max).join('').trimEnd()}${end}`;
}

export const ucfirst = (text) => {
  const value = String(text ?? '');
  return value.charAt(0).toUpperCase() + value.slice(1);
};

/** PHP number_format($n, 2): 1234.5 -> "1,234.50". */
export const formatMoney = (value) =>
  Number(value ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });