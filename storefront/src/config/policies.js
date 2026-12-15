import { lazy } from 'react';

/**
 * Every /policies/:slug page. To add a page, create its component in src/pages/policies/ and add one entry here.
 * The slugs match the links in config/navigation.js (footer and menu).
 */
export const POLICY_PAGES = {
  'about-us': {
    title: 'About us',
    description: 'Who we are, what we believe in and how to reach us.',
    Component: lazy(() => import('@/pages/policies/AboutUsPolicy')),
  },
  'contact-us': {
    title: 'Contact us',
    description: 'Our email, phone, address and social links.',
    Component: lazy(() => import('@/pages/policies/ContactUsPolicy')),
  },
  'privacy-policy': {
    title: 'Privacy policy',
    description: 'How we collect, use and protect your information.',
    Component: lazy(() => import('@/pages/policies/PrivacyPolicy')),
  },
  'return-policy': {
    title: 'Return policy',
    description: 'How returns and refunds work.',
    Component: lazy(() => import('@/pages/policies/ReturnPolicy')),
  },
  'shipping-policy': {
    title: 'Shipping policy',
    description: 'Processing time, delivery charges and order tracking.',
    Component: lazy(() => import('@/pages/policies/ShippingPolicy')),
  },
  'terms-conditions': {
    title: 'Terms & conditions',
    description: 'The rules for using our website and services.',
    Component: lazy(() => import('@/pages/policies/TermsConditions')),
  },
};