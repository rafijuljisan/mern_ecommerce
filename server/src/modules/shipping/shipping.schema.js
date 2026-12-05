import { z } from 'zod';
import { money, nullableMoney, sortOrder } from '../../validators/common.js';
import { COURIERS } from '../../models/ShippingZone.js';

const base = z.object({
  name: z.string().trim().min(1, 'Name is required').max(255),
  slug: z.string().trim().max(255).optional(),
  baseCharge: money.default(0),
  perKgCharge: money.default(0),
  defaultCourier: z.union([z.null(), z.enum(COURIERS)]).optional(),
  freeAbove: nullableMoney,
  isActive: z.boolean().default(true),
  sortOrder: sortOrder.default(0),
});

export const createZoneSchema = { body: base };
export const updateZoneSchema = { body: base.partial() };
