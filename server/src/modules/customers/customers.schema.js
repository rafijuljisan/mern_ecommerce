import { z } from 'zod';
import { STATUS_FLOW } from '../../config/orderStatus.js';
import { normalizeBdPhone } from '../../utils/bdPhone.js';
import { listQuery, objectId } from '../../validators/common.js';

const PHONE_MESSAGE = 'Enter a valid Bangladeshi mobile number (01XXXXXXXXX)';

function toPhone(value, ctx) {
  const phone = normalizeBdPhone(value);
  if (!phone) {
    ctx.addIssue({ code: 'custom', message: PHONE_MESSAGE });
    return z.NEVER;
  }
  return phone;
}

/** Empty clears the number; anything else must be a valid BD mobile and is saved as 01XXXXXXXXX. */
const optionalPhone = z.union([z.null(), z.string().trim().max(30)]).transform((value, ctx) => (value ? toPhone(value, ctx) : null));
const requiredPhone = z.string().trim().min(1, 'Phone is required').max(30).transform(toPhone);

const nullableText = (max, message) =>
  z
    .union([z.null(), z.string().trim().max(max, message)])
    .optional()
    .transform((value) => value || null);

export const customerListSchema = {
  query: listQuery.extend({
    type: z.enum(['all', 'registered', 'guest']).default('all'),
    sort: z.enum(['newest', 'oldest', 'name']).default('newest'),
  }),
};

export const customerOrdersSchema = {
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    status: z.enum(STATUS_FLOW).optional(),
  }),
};

export const updateCustomerSchema = {
  body: z.object({
    name: z.string().trim().min(1, 'Name is required').max(255, 'Name is too long'),
    // Empty is allowed only for guests (they keep their placeholder); the service enforces it.
    email: z
      .union([z.null(), z.literal(''), z.string().trim().toLowerCase().email('Enter a valid email').max(255, 'Email is too long')])
      .transform((value) => value || null),
    phone: optionalPhone,
    address: nullableText(1000, 'Address is too long'),
    allowDuplicatePhone: z.boolean().default(false),
  }),
};

export const addressParams = z.object({ id: objectId, addressId: objectId });

export const addressSchema = {
  body: z.object({
    label: z.enum(['Home', 'Work', 'Other']).default('Home'),
    recipientName: z.string().trim().min(1, 'Recipient name is required').max(255, 'Recipient name is too long'),
    phone: requiredPhone,
    address: z.string().trim().min(1, 'Address is required').max(500, 'Address is too long'),
    city: z.string().trim().min(1, 'City is required').max(100, 'City is too long'),
    postalCode: nullableText(20, 'Postal code is too long'),
    isDefault: z.boolean().default(false),
  }),
};