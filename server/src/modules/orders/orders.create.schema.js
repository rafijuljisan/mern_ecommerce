import { z } from 'zod';
import { normalizeBdPhone } from '../../utils/bdPhone.js';
import { objectId } from '../../validators/common.js';
import { PAYMENT_METHODS } from '../../config/orderStatus.js';
import { MANUAL_SOURCES } from '../../services/trafficSource.js';

const blankToNull = (v) => (typeof v === 'string' ? (v.trim() === '' ? null : v.trim()) : v);
const text = (max) => z.preprocess(blankToNull, z.string().max(max).nullable().optional());
const MAX = 9_999_999;

const item = z
  .object({
    productId: objectId.nullish(),
    variantId: objectId.nullish(),
    name: text(255),
    variant: text(255),
    price: z.coerce.number().min(0).max(MAX),
    quantity: z.coerce.number().int().min(1).max(100),
  })
  .refine((i) => i.productId || i.name, { message: 'Item name is required', path: ['name'] });

/**
 * Shared by "create manual order" and "confirm incomplete order"
 * (port of AdminOrderPayloadRequest).
 */
const orderBody = z
  .object({
    name: z.string().trim().min(1, 'Name is required').max(255),
    phone: z
      .string()
      .trim()
      .min(1, 'Phone is required')
      .max(30)
      .transform((value, ctx) => {
        const normalized = normalizeBdPhone(value);
        if (!normalized) {
          ctx.addIssue({ code: 'custom', message: 'Please enter a valid phone number (e.g. 01XXXXXXXXX).' });
          return z.NEVER;
        }
        return normalized;
      }),
    email: z.preprocess(blankToNull, z.string().email('Enter a valid email address').max(255).nullable().optional()),
    address: z.string().trim().min(1, 'Address is required').max(255),
    city: text(100),
    postal: text(100),
    notes: text(1000),
    zoneId: objectId.nullish(),
    paymentMethod: z.enum(PAYMENT_METHODS),
    // Manual orders only; ignored when confirming an incomplete order.
    trafficSource: z.enum(MANUAL_SOURCES).nullish(),
    shippingCost: z.coerce.number().min(0).max(MAX),
    discount: z.coerce.number().min(0).max(MAX).nullish(),
    items: z.array(item).min(1, 'Add at least one product').max(100),
  })
  .superRefine((v, ctx) => {
    const subtotal = v.items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    if ((v.discount ?? 0) > subtotal + v.shippingCost + 0.004) {
      ctx.addIssue({ code: 'custom', path: ['discount'], message: 'Discount cannot exceed the subtotal plus shipping.' });
    }
  });

export const adminOrderSchema = { body: orderBody };

export const shippingQuoteSchema = {
  body: z.object({
    zoneId: objectId,
    items: z
      .array(
        z.object({
          productId: objectId.nullish(),
          price: z.coerce.number().min(0).max(MAX),
          quantity: z.coerce.number().int().min(1).max(100),
        })
      )
      .min(1)
      .max(100),
  }),
};

export const productSearchQuery = z.object({ q: z.string().trim().max(100).optional() });