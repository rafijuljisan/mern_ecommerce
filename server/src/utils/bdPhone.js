const BENGALI_DIGITS = { '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4', '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9' };

/**
 * Bangladeshi mobile number -> clean 11 digits (01XXXXXXXXX), or null when it cannot be
 * turned into a valid number. Port of Laravel's App\Support\BdPhone::normalize().
 */
export function normalizeBdPhone(input) {
  if (input === null || input === undefined || String(input).trim() === '') return null;

  let digits = String(input).trim().replace(/[০-৯]/g, (d) => BENGALI_DIGITS[d]).replace(/\D+/g, '');
  if (!digits) return null;

  if (digits.startsWith('00880')) digits = digits.slice(2); // 00880... international prefix
  if (digits.startsWith('880') && digits.length === 13) digits = `0${digits.slice(3)}`; // 8801712345678
  if (digits.length === 10 && digits.startsWith('1')) digits = `0${digits}`; // leading zero lost

  return /^01[3-9][0-9]{8}$/.test(digits) ? digits : null;
}

export const isValidBdPhone = (input) => normalizeBdPhone(input) !== null;