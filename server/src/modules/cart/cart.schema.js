import { z } from 'zod';
import { objectId } from '../../validators/common.js';

/** One cart line as sent by the browser. Prices are NEVER trusted; expectedPrice only detects changes. */
export const cartItemSchema = z.object({
  productId: objectId,
  variantId: objectId.nullable().optional(),
  quantity: z.coerce.number().int().min(1).max(100),
  expectedPrice: z.coerce.number().min(0).optional(),
});

export const quoteSchema = {
  body: z.object({
    items: z.array(cartItemSchema).max(50),
    zoneId: objectId.nullable().optional(),
    weightKg: z.coerce.number().min(0).max(1000).optional(),
    couponCode: z.string().trim().max(50).optional(),
  }),
};