import { z } from 'zod';
import { imageKey, sortOrder } from '../../validators/common.js';

const hex = z.string().trim().regex(/^#[0-9a-f]{6}$/i, 'Use a hex colour like #1a2b3c');
const link = z
  .string()
  .trim()
  .max(255)
  .regex(/^(https?:\/\/\S+|\/\S*)$/i, 'Use a full URL (https://…) or a path starting with /');

const base = z.object({
  title: z.string().trim().max(255).nullable().optional(),
  linkUrl: z.string().trim().max(255).nullable().optional(),
  eyebrow: z.string().trim().max(60).nullable().optional(),
  heading: z.string().trim().max(120).nullable().optional(),
  text: z.string().trim().max(300).nullable().optional(),
  ctaLabel: z.string().trim().max(30).nullable().optional(),
  ctaUrl: link.nullable().optional(),
  cta2Label: z.string().trim().max(30).nullable().optional(),
  cta2Url: link.nullable().optional(),
  colorA: hex.nullable().optional(),
  colorB: hex.nullable().optional(),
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
