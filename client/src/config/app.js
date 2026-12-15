export const APP_NAME = import.meta.env.VITE_APP_NAME || 'LikeyShop';

const trimSlash = (url) => String(url).replace(/\/+$/, '');

// Development: the storefront always runs on port 5174 next to the admin panel, so a stale
// VITE_STOREFRONT_URL in .env cannot send "View store" to the wrong port.
// Production: set VITE_STOREFRONT_URL to the public store address.
export const STOREFRONT_URL = import.meta.env.DEV
  ? `${window.location.protocol}//${window.location.hostname}:5174`
  : trimSlash(import.meta.env.VITE_STOREFRONT_URL || window.location.origin);