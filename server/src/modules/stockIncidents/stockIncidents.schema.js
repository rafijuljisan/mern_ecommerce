import { z } from 'zod';

const text = (max) => z.string().trim().max(max);
const objectId = z.string().trim().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id.');
const day = z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date.');
const token = z.string().trim().min(8, 'Missing request token.').max(100);
const amount = z.coerce.number({ message: 'Enter a valid amount.' }).min(0.01, 'Enter a valid amount.').max(99999999, 'Enter a valid amount.');

/** One report: either an order's lost / damaged units, or stock lost by us / a sample. */
export const recordSchema = z.object({
  mode: z.enum(['order', 'stock']),
  type: z.string().trim().min(1, 'Choose an incident type.'),
  incidentDate: day,
  reason: text(255).default(''),
  note: text(1000).default(''),
  token,

  // order mode
  orderId: objectId.optional(),
  lines: z
    .array(z.object({ itemId: objectId, quantity: z.coerce.number().int().min(0).max(100000) }))
    .max(200)
    .optional(),

  // stock mode
  productId: objectId.optional(),
  variantId: objectId.nullish(),
  quantity: z.coerce.number().int().min(1, 'The quantity must be at least 1.').max(100000).optional(),
  recipientName: text(150).default(''),
});

export const fileClaimSchema = z.object({ amount });

export const claimPaymentSchema = z.object({
  amount,
  date: day.optional(),
  reference: text(100).default(''),
  token,
});

export const reverseSchema = z.object({
  reason: text(400).min(5, 'Please describe the reason in a few words.'),
});