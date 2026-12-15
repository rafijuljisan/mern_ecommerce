import { lineKey } from '@/lib/cart';
import { getAttribution } from '@/lib/visitorTracker';

/* ------------------------------------------------ payment ------------------------------------------------ */

const PAYMENT_LABELS = {
  cod: 'Cash on delivery',
  bkash: 'bKash',
  nagad: 'Nagad',
  rocket: 'Rocket',
  upay: 'Upay',
  card: 'Card',
  bank: 'Bank transfer',
};

/** Pass `t` to get the Bangla name when the customer is reading Bangla. */
export const paymentLabel = (method, t) => {
  const key = String(method).toLowerCase();
  if (t && Object.hasOwn(PAYMENT_LABELS, key)) return t(`pay_${key}`);
  return PAYMENT_LABELS[key] ?? String(method).replace(/[_-]+/g, ' ').replace(/^./, (c) => c.toUpperCase());
};

/* ------------------------------------------------ phone ------------------------------------------------ */

const toLatin = (value) => String(value ?? '').replace(/[০-৯]/g, (digit) => '০১২৩৪৫৬৭৮৯'.indexOf(digit));
export const toLatinDigits = toLatin;

/** 01XXXXXXXXX, +8801XXXXXXXXX or 8801XXXXXXXXX (Bengali digits accepted). The server normalises it again. */
export const isValidBdPhone = (value) => /^(?:\+?88)?01[3-9]\d{8}$/.test(toLatin(value).replace(/[\s\-()]/g, ''));

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/* ------------------------------------------------- form ------------------------------------------------- */

export const emptyForm = () => ({
  name: '',
  phone: '',
  email: '',
  address: '',
  city: '',
  postalCode: '',
  notes: '',
  weightKg: '1',
  zoneId: '',
  paymentMethod: 'cod',
  agreeTerms: true, // pre-checked; the customer can still untick it, and the server still requires it
  couponCode: '',
  hpWebsite: '', // honeypot: real visitors never see or fill this
});

/** Order in which the first invalid field is focused. */
export const FIELD_ORDER = ['name', 'phone', 'email', 'address', 'city', 'postalCode', 'zoneId', 'weightKg', 'notes', 'paymentMethod', 'agreeTerms'];

const trimmed = (value) => String(value ?? '').trim();

/** Client-side mirror of the server rules (the server stays the authority). Returns { field: message }. */
export function validateForm(form, config, t) {
  const f = config.fields;
  const errors = {};

  if (!trimmed(form.name)) errors.name = t('v_name_required');

  const check = (key, field, labelKey, test) => {
    if (!f[key].visible) return;
    const value = trimmed(form[field]);
    if (!value) {
      if (f[key].required) errors[field] = t('v_required', { label: t(labelKey) });
      return;
    }
    const problem = test?.(value);
    if (problem) errors[field] = problem;
  };

  check('phone', 'phone', 'field_phone', (v) => (isValidBdPhone(v) ? '' : t('v_phone')));
  check('email', 'email', 'field_email', (v) => (EMAIL.test(v) ? '' : t('v_email')));
  check('address', 'address', 'field_address');
  check('city', 'city', 'field_city');
  check('postal', 'postalCode', 'field_postal');
  check('notes', 'notes', 'field_notes');

  if (f.zone.visible && f.zone.required && config.zones.length > 0 && !form.zoneId) {
    errors.zoneId = t('v_zone');
  }

  if (f.weight.visible) {
    const weight = trimmed(form.weightKg);
    if (!weight) {
      if (f.weight.required) errors.weightKg = t('v_required', { label: t('field_weight') });
    } else if (!(Number(weight) >= 0)) {
      errors.weightKg = t('v_weight_invalid');
    }
  }

  if (!form.paymentMethod) errors.paymentMethod = t('v_payment');
  if (!form.agreeTerms) errors.agreeTerms = t('err_agree_terms');

  return errors;
}

/** The weight used for shipping: the typed value, or 1 kg when the field is hidden / empty. */
export function shippingWeight(form, config) {
  if (!config?.fields.weight.visible) return 1;
  const weight = Number(trimmed(form.weightKg));
  return Number.isFinite(weight) && weight > 0 ? weight : 1;
}

/* ------------------------------------------------- payloads ------------------------------------------------- */

const cookie = (name) => {
  try {
    return document.cookie
      .split('; ')
      .find((row) => row.startsWith(`${name}=`))
      ?.slice(name.length + 1);
  } catch {
    return undefined;
  }
};

function readTracking() {
  const attribution = getAttribution();
  const first = attribution.first;
  return {
    landingUrl: first?.landing_path ? `${location.origin}${first.landing_path}` : undefined,
    fbc: cookie('_fbc'),
    fbp: cookie('_fbp'),
    ttp: cookie('_ttp'),
    ttclid: new URLSearchParams(location.search).get('ttclid') ?? attribution.last?.ttclid ?? first?.ttclid ?? undefined,
  };
}

const cartItems = (lines) =>
  lines.map(({ productId, variantId, quantity }) => ({ productId, variantId: variantId ?? null, quantity }));

/** The body of POST /api/checkout/orders. Hidden fields are never sent. */
export function buildOrderPayload({ form, config, lines, appliedCoupon, expectedTotal, customerChoice }) {
  const f = config.fields;
  const text = (value) => trimmed(value) || undefined;

  return {
    name: trimmed(form.name),
    email: f.email.visible ? text(form.email) : undefined,
    phone: f.phone.visible ? text(toLatin(form.phone)) : undefined,
    address: f.address.visible ? text(form.address) : undefined,
    city: f.city.visible ? text(form.city) : undefined,
    postalCode: f.postal.visible ? text(form.postalCode) : undefined,
    notes: f.notes.visible ? text(form.notes) : undefined,
    zoneId: f.zone.visible && form.zoneId ? form.zoneId : undefined,
    weightKg: f.weight.visible && trimmed(form.weightKg) !== '' ? Number(form.weightKg) : undefined,
    paymentMethod: form.paymentMethod,
    agreeTerms: form.agreeTerms === true,
    couponCode: appliedCoupon || undefined,
    items: cartItems(lines),
    expectedTotal,
    customerChoice: customerChoice || undefined,
    hpWebsite: form.hpWebsite || undefined,
    attribution: getAttribution(),
    tracking: readTracking(),
  };
}

/** The body of POST /api/leads/autosave (abandoned checkout capture). */
export function buildLeadPayload({ form, lines, source }) {
  const text = (value) => trimmed(value) || undefined;
  return {
    source,
    name: text(form.name),
    phone: text(toLatin(form.phone)),
    email: text(form.email),
    address: text(form.address),
    city: text(form.city),
    postalCode: text(form.postalCode),
    zoneId: form.zoneId || undefined,
    couponCode: text(form.couponCode),
    items: cartItems(lines),
    attribution: getAttribution(),
    tracking: readTracking(),
  };
}

/* ------------------------------------------------- helpers ------------------------------------------------- */

/** Priced lines from POST /api/cart/quote, by the same "productId_variantId" key the cart uses. */
export const indexQuote = (quote) => new Map((quote?.lines ?? []).map((line) => [line.key, line]));

export const localKey = (line) => lineKey(line.productId, line.variantId);

/** Turns an axios error from the API into { status, code, message, fields, maskedEmail }. */
export function readError(error) {
  const response = error?.response;
  const data = response?.data ?? {};
  const fields = {};

  for (const entry of Array.isArray(data.errors) ? data.errors : []) {
    if (entry?.field && !fields[entry.field]) fields[entry.field] = entry.message;
  }

  return {
    status: response?.status ?? 0,
    code: data.code ?? null,
    message: data.message || (response ? 'Something went wrong. Please try again.' : 'Could not reach the store. Check your connection and try again.'),
    fields,
    maskedEmail: data.maskedEmail ?? null,
    hasServerMessage: Boolean(data.message), // false: the text above is our own English fallback
  };
}
