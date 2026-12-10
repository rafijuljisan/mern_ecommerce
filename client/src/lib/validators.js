// Same rules as server/src/modules/auth/auth.schema.js
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BD_PHONE_RE = /^(?:\+?88)?01[3-9]\d{8}$/;

export function validateLogin({ email, password }) {
  const errors = {};

  if (!email.trim()) errors.email = 'Email is required';
  else if (!EMAIL_RE.test(email.trim())) errors.email = 'Enter a valid email';

  if (!password) errors.password = 'Password is required';

  return errors;
}

export function validateRegister({ name, email, phone, password, passwordConfirmation }) {
  const errors = {};

  if (name.trim().length < 2) errors.name = 'Name is too short';
  else if (name.trim().length > 100) errors.name = 'Name is too long';

  if (!email.trim()) errors.email = 'Email is required';
  else if (!EMAIL_RE.test(email.trim())) errors.email = 'Enter a valid email';

  if (phone.trim() && !BD_PHONE_RE.test(phone.trim())) {
    errors.phone = 'Enter a valid Bangladeshi mobile number';
  }

  if (password.length < 8) errors.password = 'Password must be at least 8 characters';
  else if (password.length > 128) errors.password = 'Password is too long';

  if (!passwordConfirmation) errors.passwordConfirmation = 'Please confirm your password';
  else if (passwordConfirmation !== password) errors.passwordConfirmation = 'Passwords do not match';

  return errors;
}

/** 0 = too short, 1 = weak ... 4 = strong. */
export function getPasswordLevel(password) {
  if (!password || password.length < 8) return 0;

  let level = 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) level += 1;
  if (/\d/.test(password)) level += 1;
  if (/[^A-Za-z0-9]/.test(password) || password.length >= 14) level += 1;

  return level;
}