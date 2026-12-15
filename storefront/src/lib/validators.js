export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const MIN_PASSWORD_LENGTH = 8;

/** Only a path on this site: stops a crafted link from sending the customer elsewhere after sign-in. */
export const safeNext = (value, fallback = '/account') =>
  typeof value === 'string' && /^\/(?![/\\])\S{0,300}$/.test(value) ? value : fallback;
