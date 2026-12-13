/** Static storefront links. Categories come from the API (see hooks/useCategories.js). */

export const NAV_LEADING = [{ to: '/shop', label: 'All products' }];

export const NAV_TRAILING = [
  { to: '/flash-sale', label: 'Flash sale', flash: true },
  { to: '/track-order', label: 'Track order' },
  { to: '/policies/about-us', label: 'About us' },
  { to: '/policies/shipping-policy', label: 'Delivery info' },
];

export const HELP_LINKS = [
  { to: '/policies/shipping-policy', label: 'Delivery info' },
  { to: '/policies/return-policy', label: 'Return policy' },
  { to: '/track-order', label: 'Track order' },
  { to: '/policies/privacy-policy', label: 'Privacy policy' },
  { to: '/policies/terms-conditions', label: 'Terms & conditions' },
  { to: '/policies/about-us', label: 'About us' },
  { to: '/policies/contact-us', label: 'Contact us' },
];

export const ACCOUNT_PATH = '/account';
export const CART_PATH = '/cart';
export const CHECKOUT_PATH = '/checkout';