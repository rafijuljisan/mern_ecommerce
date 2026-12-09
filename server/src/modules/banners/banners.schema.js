import { z } from 'zod';
import { imageKey, sortOrder } from '../../validators/common.js';

const base = z.object({
  title: z.string().trim().max(255).nullable().optional(),
  linkUrl: z.string().trim().max(255).nullable().optional(),
  image: imageKey,
  mobileImage: imageKey.nullable().optional(),
  bannerType: z.string().trim().min(1).max(50),
  sortOrder,
  isActive: z.boolean(),
});

// Defaults apply on create only: on update, a field that is not sent must stay untouched.
const createBase = base.extend({
  bannerType: z.string().trim().min(1).max(50).default('slider'),
  sortOrder: sortOrder.default(0),
  isActive: z.boolean().default(true),
});

export const createBannerSchema = { body: createBase };
export const updateBannerSchema = { body: base.partial() };
export const publicBannerQuery = z.object({ type: z.string().trim().max(50).optional() });
