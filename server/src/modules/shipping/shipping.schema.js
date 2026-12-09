import { z } from 'zod';
import { money, nullableMoney, sortOrder } from '../../validators/common.js';
import { COURIERS } from '../../models/ShippingZone.js';

const base = z.object({
  name: z.string().trim().min(1, 'Name is required').max(255),
  slug: z.string().trim().max(255).optional(),
  baseCharge: money,
  perKgCharge: money,
  defaultCourier: z.union([z.null(), z.enum(COURIERS)]).optional(),
  freeAbove: nullableMoney,
  isActive: z.boolean(),
  sortOrder,
});

// Defaults apply on create only: on update, a field that is not sent must stay untouched.
const createBase = base.extend({
  baseCharge: money.default(0),
  perKgCharge: money.default(0),
  isActive: z.boolean().default(true),
  sortOrder: sortOrder.default(0),
});

export const createZoneSchema = { body: createBase };
export const updateZoneSchema = { body: base.partial() };
