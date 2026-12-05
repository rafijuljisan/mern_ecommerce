import { z } from 'zod';
import { boolish, objectId } from '../../validators/common.js';
import { cleanDate } from '../../utils/dhaka.js';
import { PAYMENT_METHODS, SALES_CHANNELS, STATUS_FLOW } from '../../config/orderStatus.js';

// Like Laravel's Order::cleanDate: a malformed date is ignored instead of failing the request.
const dateParam = z
  .string()
  .optional()
  .transform((v) => cleanDate(v) ?? undefined);

const text = (max) => z.string().trim().max(max).optional();

export const adminOrderQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: text(100),
  status: z.enum(STATUS_FLOW).optional(),
  flagged: boolish.optional(),
  method: z.enum(PAYMENT_METHODS).optional(),
  courier: text(30),
  channel: z.enum(SALES_CHANNELS).optional(),
  source: text(40),
  confirmedBy: z.union([z.literal('none'), objectId]).optional(),
  confirmedFrom: dateParam,
  confirmedTo: dateParam,
  dateStart: dateParam,
  dateEnd: dateParam,
  createdFrom: z.coerce.date().optional(),
  createdTo: z.coerce.date().optional(),
  orderLimit: z.enum(['lt500', '500-1000', '1000-5000', 'gt5000']).optional(),
  sort: z.enum(['createdAt', 'total', 'status']).default('createdAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
});

export const confirmationsQuery = z.object({ from: dateParam, to: dateParam });

export const changeStatusSchema = {
  body: z
    .object({
      status: z.enum(STATUS_FLOW),
      reason: text(255), // cancel reason / hold reason
      shipAfter: z.coerce.date().optional(), // required for "scheduled"
      note: text(255), // custom line for the status history
    })
    .superRefine((v, ctx) => {
      if (v.status === 'cancelled' && !v.reason) {
        ctx.addIssue({ code: 'custom', path: ['reason'], message: 'A cancel reason is required' });
      }
      if (v.status === 'scheduled') {
        if (!v.shipAfter) ctx.addIssue({ code: 'custom', path: ['shipAfter'], message: 'Choose when to ship this order' });
        else if (v.shipAfter <= new Date()) {
          ctx.addIssue({ code: 'custom', path: ['shipAfter'], message: 'The ship date must be in the future' });
        }
      }
    }),
};

export const addNoteSchema = {
  body: z.object({ body: z.string().trim().min(1, 'Note cannot be empty').max(5000) }),
};