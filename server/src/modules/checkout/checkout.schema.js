import { z } from 'zod';
import { ApiError } from '../../utils/ApiError.js';
import { normalizeBdPhone } from '../../utils/bdPhone.js';
import { objectId } from '../../validators/common.js';
import { PAYMENT_METHODS } from '../../config/orderStatus.js';
import { cartItemSchema } from '../cart/cart.schema.js';

// Blank strings count as "not provided".
const str = (max) =>
  z.preprocess(
    (v) => (typeof v === 'string' ? (v.trim() === '' ? undefined : v.trim()) : v),
    z.string().max(max).optional()
  );

const baseSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(255),
  email: str(255),
  phone: str(30),
  address: str(500),
  city: str(100),
  postalCode: str(20),
  notes: str(1000),

  paymentMethod: z.enum(PAYMENT_METHODS, { errorMap: () => ({ message: 'Choose a payment method' }) }),
  agreeTerms: z.literal(true, { errorMap: () => ({ message: 'Please agree to the Terms and Conditions to place your order.' }) }),

  items: z.array(cartItemSchema).min(1, 'Your cart is empty').max(50),
  zoneId: objectId.nullable().optional(),
  weightKg: z.coerce.number().min(0).max(1000).optional(),
  couponCode: str(50),
  expectedTotal: z.coerce.number().min(0).optional(),

  customerChoice: z.enum(['phone', 'email', 'new']).optional(), // answer to a CUSTOMER_CONFLICT
  hpWebsite: z.string().max(255).optional(), // honeypot: real users never fill it in

  // Attribution is best-effort and must never block an order, so it is sanitised later, not validated here.
  attribution: z.any().optional(),
  tracking: z.any().optional(),
});

const toErrors = (issues) => issues.map((i) => ({ field: i.path.join('.') || 'body', message: i.message }));

/**
 * Validates the checkout body. Which customer fields are visible/required comes from the
 * admin settings (see checkout.config.js); hidden fields are dropped.
 * Throws ApiError(422) with field errors.
 */
export function parseCheckout(body, fields) {
  const parsed = baseSchema.safeParse(body);
  if (!parsed.success) throw new ApiError(422, 'Validation failed', toErrors(parsed.error.issues));

  const data = { ...parsed.data };
  const errors = [];
  const fail = (field, message) => errors.push({ field, message });

  const rule = (key, field, label, check) => {
    const f = fields[key];
    if (!f.visible) {
      data[field] = undefined;
      return;
    }
    if (data[field] === undefined) {
      if (f.required) fail(field, `${label} is required`);
      return;
    }
    check?.();
  };

  rule('email', 'email', 'Email', () => {
    if (!z.string().email().safeParse(data.email).success) fail('email', 'Enter a valid email address');
  });

  rule('phone', 'phone', 'Phone number', () => {
    const normalized = normalizeBdPhone(data.phone);
    if (!normalized) fail('phone', 'Please enter a valid phone number (e.g. 01XXXXXXXXX).');
    else data.phone = normalized; // stored in one format: duplicate checks and blacklists rely on it
  });

  rule('address', 'address', 'Address');
  rule('city', 'city', 'City');
  rule('postal', 'postalCode', 'Postal code');
  rule('notes', 'notes', 'Notes');

  if (!fields.weight.visible) data.weightKg = 1;
  else if (data.weightKg === undefined) {
    if (fields.weight.required) fail('weightKg', 'Weight is required');
    else data.weightKg = 1;
  }

  if (errors.length) throw new ApiError(422, 'Validation failed', errors);
  return data;
}