import { EMAIL_RE } from '@/lib/validators';

/** Laravel PHOTO_RULES: max 2 MB. */
export const MAX_AVATAR_MB = 2;

/** Name + email rules shared by the invite and edit-profile forms (same as staff.schema.js). */
export function validateStaffIdentity({ name, email }) {
  const errors = {};

  if (!name.trim()) errors.name = 'Name is required';
  else if (name.trim().length > 255) errors.name = 'Name is too long';

  if (!email.trim()) errors.email = 'Email is required';
  else if (!EMAIL_RE.test(email.trim())) errors.email = 'Enter a valid email';

  return errors;
}

const dateTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Dhaka',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

const dateOnly = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dhaka', day: '2-digit', month: 'short', year: 'numeric' });

export const formatDhakaDateTime = (value) => (value ? dateTime.format(new Date(value)) : '—');
export const formatDhakaDate = (value) => (value ? dateOnly.format(new Date(value)) : '—');