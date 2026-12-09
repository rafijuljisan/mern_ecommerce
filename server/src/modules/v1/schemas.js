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

/* ------------------------------ notifications, device tokens ------------------------------ */

export const notificationIndexQuery = z
  .object({ per_page: optional(int('per_page', 1, 50)), unread: optional(bool), page: optional(int('page', 1, 100000)) })
  .passthrough();

export const deviceTokenSchema = {
  body: z.object({
    token: z
      .string(required('token'))
      .min(1, 'The token field is required.')
      .max(255, 'The token field must not be greater than 255 characters.'),
    platform: optional(oneOf('platform', ['android', 'ios'])),
  }),
};

export const deviceTokenRemoveSchema = {
  body: z.object({ token: z.string(required('token')).min(1, 'The token field is required.') }),
};

/* ------------------------------------ team chat ------------------------------------ */

// `mentions` is checked in the controller (it may be a JSON string or an array), so it is only let through here.
const chatBody = optional(
  z.string(required('body')).refine((v) => Array.from(v).length <= 4000, 'The body field must not be greater than 4000 characters.')
);

export const sendChatMessageSchema = { body: z.object({ body: chatBody, mentions: z.any().optional() }) };
export const editChatMessageSchema = { body: z.object({ body: chatBody, mentions: z.any().optional() }) };

/* ---------------------------- dashboard, bulk, items, fraud ---------------------------- */

const isBlank = (v) => v === undefined || v === null || v === '';
const intLike = (v) => (typeof v === 'number' ? Number.isInteger(v) : typeof v === 'string' && /^[+-]?\d+$/.test(v.trim()));
const numLike = (v) => (typeof v === 'number' ? Number.isFinite(v) : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)));

/** Laravel's `ids: required|array|min:1|max:N` + `ids.*: required|integer|distinct`. */
const idList = (field, max) =>
  z
    .array(z.any(), {
      required_error: `The ${field} field is required.`,
      invalid_type_error: `The ${field} field must be an array.`,
    })
    .min(1, `The ${field} field must have at least 1 items.`)
    .max(max, `The ${field} field must not have more than ${max} items.`)
    .superRefine((rows, ctx) => {
      const seen = new Set();
      rows.forEach((v, i) => {
        const add = (message) => ctx.addIssue({ code: 'custom', path: [i], message });
        if (isBlank(v)) return add(`The ${field}.${i} field is required.`);
        if (!intLike(v)) return add(`The ${field}.${i} field must be an integer.`);
        if (seen.has(Number(v))) add(`The ${field}.${i} field has a duplicate value.`);
        seen.add(Number(v));
        return undefined;
      });
    })
    .transform((rows) => rows.map(Number));

const ymd = (field) =>
  z.string().refine((v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && cleanDate(v) !== null, `The ${label(field)} field must match the format Y-m-d.`);

export const dashboardQuery = z
  .object({ date_start: optional(ymd('date_start')), date_end: optional(ymd('date_end')) })
  .passthrough()
  .superRefine((v, ctx) => {
    if (v.date_start && v.date_end && v.date_end < v.date_start) {
      ctx.addIssue({ code: 'custom', path: ['date_end'], message: 'The date end field must be a date after or equal to date start.' });
    }
  });

/** items.*.id|quantity|unit_price with Laravel's rules and messages. */
const itemEdits = z
  .array(z.any(), { required_error: 'The items field is required.', invalid_type_error: 'The items field must be an array.' })
  .min(1, 'The items field must have at least 1 items.')
  .superRefine((rows, ctx) => {
    rows.forEach((row, i) => {
      const r = row && typeof row === 'object' ? row : {};
      const check = (field, validate) => {
        const name = `items.${i}.${field}`;
        const problem = isBlank(r[field]) ? `The ${name} field is required.` : validate(r[field], name);
        if (problem) ctx.addIssue({ code: 'custom', path: [i, field], message: problem });
      };

      check('id', (v, name) => (intLike(v) ? null : `The ${name} field must be an integer.`));
      check('quantity', (v, name) => {
        if (!intLike(v)) return `The ${name} field must be an integer.`;
        if (Number(v) < 1) return `The ${name} field must be at least 1.`;
        return Number(v) > 9999 ? `The ${name} field must not be greater than 9999.` : null;
      });
      check('unit_price', (v, name) => {
        if (!numLike(v)) return `The ${name} field must be a number.`;
        if (Number(v) < 0) return `The ${name} field must be at least 0.`;
        return Number(v) > 9999999 ? `The ${name} field must not be greater than 9999999.` : null;
      });
    });
  })
  .transform((rows) => rows.map((r) => ({ id: Number(r.id), quantity: Number(r.quantity), unit_price: Number(r.unit_price) })));

export const updateItemsSchema = { body: z.object({ items: itemEdits }) };

export const bulkIdsSchema = { body: z.object({ ids: idList('ids', 100) }) };

export const bulkStatusSchema = {
  body: z
    .object({
      ids: idList('ids', 100),
      status: oneOf('status', STATUS_FLOW),
      cancel_reason: optional(
        z.string().min(3, 'The cancel reason field must be at least 3 characters.').max(255, 'The cancel reason field must not be greater than 255 characters.')
      ),
    })
    .superRefine((v, ctx) => {
      if (v.status === 'cancelled' && !v.cancel_reason) {
        ctx.addIssue({ code: 'custom', path: ['cancel_reason'], message: 'The cancel reason field is required.' });
      }
    }),
};

export const labelsSchema = {
  body: z.object({ ids: idList('ids', 50), size: optional(oneOf('size', ['2x3', '3x3'])) }),
};

export const cancelAndFlagSchema = {
  body: z.object({ cancel_reason: str('cancel_reason', 255).trim().min(3, 'The cancel reason field must be at least 3 characters.') }),
};

export const directDeliverySchema = { body: z.object({ note: optional(str('note', 200)) }) };

/* ------------------------------ courier, pickup, returns ------------------------------ */

export const bulkSyncSchema = { body: z.object({ ids: idList('ids', 25) }) };

export const returnRequestSchema = { body: z.object({ reason: optional(str('reason', 500)) }) };

export const pickupRequestSchema = {
  body: z.object({ quantity: optional(int('quantity', 1, 9999)), note: optional(str('note', 500)) }),
};

const idField = (field) => optional(int(field, 0, 2_147_483_647));

export const bookCourierSchema = {
  body: z
    .object({
      courier: z.preprocess(
        blank,
        z.string(required('courier')).refine((v) => ['steadfast', 'carrybee'].includes(v), 'The selected courier is invalid.')
      ),
      // Steadfast
      district_name: optional(str('district_name', 100)),
      thana_name: optional(str('thana_name', 100)),
      // Carrybee
      city_id: idField('city_id'),
      zone_id: idField('zone_id'),
      area_id: idField('area_id'),
      delivery_type: optional(
        z.coerce.number().refine((v) => [1, 2].includes(v), 'The selected delivery type is invalid.')
      ),
      store_id: optional(str('store_id', 100)),
      weight_grams: optional(
        z.coerce
          .number({ invalid_type_error: 'The weight grams field must be an integer.' })
          .int('The weight grams field must be an integer.')
          .min(1, 'The weight grams field must be at least 1.')
          .max(25000, 'The weight grams field must not be greater than 25000.')
      ),
    })
    .superRefine((v, ctx) => {
      const need = { steadfast: ['district_name', 'thana_name'], carrybee: ['city_id', 'zone_id'] }[v.courier] ?? [];
      for (const field of need) {
        if (isBlank(v[field])) {
          ctx.addIssue({ code: 'custom', path: [field], message: `The ${label(field)} field is required when courier is ${v.courier}.` });
        }
      }
    }),
};
