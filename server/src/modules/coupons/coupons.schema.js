import { z } from 'zod';
import { money, nullableMoney } from '../../validators/common.js';

const base = z.object({
  code: z.string().trim().min(2).max(50).regex(/^[A-Za-z0-9_-]+$/, 'Use letters, numbers, - or _ only'),
  type: z.enum(['fixed', 'percent']),
  value: money,
  minSpend: nullableMoney,
  expiresOn: z
    .union([z.null(), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD')])
    .optional(),
  isActive: z.boolean(),
});

// Defaults apply on create only: on update, a field that is not sent must stay untouched.
const createBase = base.extend({
  type: z.enum(['fixed', 'percent']).default('fixed'),
  isActive: z.boolean().default(true),
});

const percentCheck = (v, ctx) => {
  if (v.type === 'percent' && v.value != null && v.value > 100) {
    ctx.addIssue({ code: 'custom', path: ['value'], message: 'A percent coupon cannot be more than 100' });
  }
};

export const createCouponSchema = { body: createBase.superRefine(percentCheck) };
export const updateCouponSchema = { body: base.partial().superRefine(percentCheck) };

export const validateCouponSchema = {
  body: z.object({
    code: z.string().trim().min(1).max(50),
    subtotal: money,
  }),
};
