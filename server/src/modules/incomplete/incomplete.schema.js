import { z } from 'zod';
import { objectId } from '../../validators/common.js';
import { CALL_STATUS_KEYS } from '../../config/incompleteOrder.js';
import { cartItemSchema } from '../cart/cart.schema.js';

const str = (max) =>
  z.preprocess((v) => (typeof v === 'string' ? (v.trim() === '' ? undefined : v.trim()) : undefined), z.string().max(max).optional());

/** Lenient on purpose: autosave must never fail loudly, it just saves what it can. */
export const autosaveSchema = z.object({
  source: z.enum(['checkout', 'quick_checkout', 'landing']).catch('checkout'),
  landingSlug: str(100),
  name: str(255),
  phone: str(30),
  email: str(255),
  address: str(500),
  city: str(100),
  postalCode: str(100),
  zoneId: objectId.nullish().catch(undefined),
  couponCode: str(50),
  items: z.array(cartItemSchema).max(50).catch([]),
  attribution: z.any().optional(),
  tracking: z.any().optional(),
});

export const incompleteListQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(15),
  search: z.string().trim().max(100).optional(),
  callStatus: z.enum(CALL_STATUS_KEYS).optional(),
});

export const callStatusSchema = { body: z.object({ status: z.enum(CALL_STATUS_KEYS) }) };