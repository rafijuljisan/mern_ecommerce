/** Stops spreadsheet formula injection: cells starting with = + - @ are prefixed with a quote. */
export const csvSafe = (value) =>
  typeof value === 'string' && value !== '' && /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;

/** One CSV line (RFC 4180 quoting), already protected against formula injection. */
export function csvRow(values) {
  return `${values
    .map((v) => {
      const text = String(csvSafe(v ?? ''));
      return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    })
    .join(',')}\r\n`;
}