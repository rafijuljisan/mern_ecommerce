import { z } from 'zod';
import { STATUS_FLOW } from '../../config/orderStatus.js';
import { CALL_STATUS_KEYS } from '../../config/incompleteOrder.js';
import { SOURCES } from '../../services/trafficSource.js';
import { cleanDate } from '../../utils/dhaka.js';

// Same validation rules and Laravel-style messages as the PHP controllers (snake_case field names).
const blank = (v) => (v === '' || v === null ? undefined : v);
const label = (field) => field.replace(/_/g, ' ');
const required = (field) => ({
  required_error: `The ${label(field)} field is required.`,
  invalid_type_error: `The ${label(field)} field must be a string.`,
});
const optional = (schema) => z.preprocess(blank, schema.optional());
const str = (field, max) => z.string(required(field)).max(max, `The ${label(field)} field must not be greater than ${max} characters.`);
const oneOf = (field, values) => z.enum(values, { errorMap: () => ({ message: `The selected ${label(field)} is invalid.` }) });
const date = (field) =>
  z.string().refine((v) => cleanDate(String(v).slice(0, 10)) !== null, `The ${label(field)} field must be a valid date.`);
const bool = z
  .union([z.boolean(), z.number().int().min(0).max(1), z.enum(['0', '1', 'true', 'false'])])
  .transform((v) => v === true || v === 1 || v === '1' || v === 'true');
const int = (field, min, max) =>
  z.coerce.number({ invalid_type_error: `The ${label(field)} field must be an integer.` }).int(`The ${label(field)} field must be an integer.`).min(min).max(max);

export const loginSchema = {
  body: z.object({
    email: z.string(required('email')).trim().email('The email field must be a valid email address.'),
    password: z.string(required('password')).min(1, 'The password field is required.'),
    device_name: optional(str('device_name', 255)),
  }),
};

export const googleLoginSchema = {
  body: z.object({
    provider_token: z.string(required('provider_token')).min(1, 'The provider token field is required.'),
    device_name: optional(str('device_name', 255)),
  }),
};

export const orderIndexQuery = z
  .object({
    search: optional(str('search', 255)),
    status: optional(oneOf('status', STATUS_FLOW)),
    flagged: optional(bool),
    method: optional(str('method', 50)),
    courier: optional(str('courier', 50)),
    channel: optional(str('channel', 50)),
    source: optional(str('source', 40)),
    date_start: optional(date('date_start')),
    date_end: optional(date('date_end')),
    order_limit: optional(oneOf('order_limit', ['lt500', '500-1000', '1000-5000', 'gt5000'])),
    sort_field: optional(oneOf('sort_field', ['created_at', 'total', 'status', 'customer_name', 'order_number', 'payment_method'])),
    sort_direction: optional(oneOf('sort_direction', ['asc', 'desc'])),
    per_page: optional(int('per_page', 1, 50)),
    page: optional(int('page', 1, 100000)),
  })
  .passthrough()
  .superRefine((v, ctx) => {
    if (v.date_start && v.date_end && v.date_end.slice(0, 10) < v.date_start.slice(0, 10)) {
      ctx.addIssue({ code: 'custom', path: ['date_end'], message: 'The date end field must be a date after or equal to date start.' });
    }
  });

export const updateStatusSchema = {
  body: z.object({
    status: oneOf('status', STATUS_FLOW),
    note: optional(str('note', 500)),
    cancel_reason: optional(
      z.string().min(3, 'The cancel reason field must be at least 3 characters.').max(255, 'The cancel reason field must not be greater than 255 characters.')
    ),
  }),
};

export const paymentStatusSchema = { body: z.object({ status: oneOf('status', ['unpaid', 'paid', 'refunded']) }) };

export const trackingSchema = {
  body: z.object({
    tracking_number: optional(str('tracking_number', 100)),
    tracking_url: optional(str('tracking_url', 500).url('The tracking url field must be a valid URL.')),
  }),
};

export const customerSchema = {
  body: z.object({
    name: str('name', 255).trim().min(1, 'The name field is required.'),
    email: optional(str('email', 255).email('The email field must be a valid email address.')),
    phone: optional(str('phone', 20)),
    address: str('address', 255).trim().min(1, 'The address field is required.'),
    city: optional(str('city', 100)),
    postal: optional(str('postal', 100)),
  }),
};

export const deliveryNoteSchema = { body: z.object({ note: optional(str('note', 500)) }) };

export const trafficSourceSchema = { body: z.object({ source: oneOf('source', Object.keys(SOURCES)) }) };

export const noteSchema = { body: z.object({ body: str('body', 2000).trim().min(1, 'The body field is required.') }) };

export const scheduleSchema = {
  body: z.object({ ship_after: z.string(required('ship_after')).min(1, 'The ship after field is required.'), note: optional(str('note', 500)) }),
};

export const holdSchema = { body: z.object({ reason: str('reason', 500).trim().min(1, 'The reason field is required.') }) };

export const leadIndexQuery = z
  .object({ search: optional(str('search', 255)), per_page: optional(int('per_page', 1, 50)), page: optional(int('page', 1, 100000)) })
  .passthrough();

export const callStatusSchema = { body: z.object({ status: oneOf('status', CALL_STATUS_KEYS) }) };

export const productSearchQuery = z.object({ q: optional(str('q', 100)) }).passthrough();
