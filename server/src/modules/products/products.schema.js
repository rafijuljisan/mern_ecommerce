import { z } from 'zod';
import { boolish, imageKey, money, nullableMoney, objectId, sortOrder } from '../../validators/common.js';

const nullableText = (max) => z.string().trim().max(max).nullable().optional();
const nullableDate = z.union([z.null(), z.coerce.date()]).optional();

const variantInput = z.object({
  id: objectId.optional(), // send the existing id to keep a variant's identity
  sku: z.string().trim().min(1, 'SKU is required').max(100),
  title: nullableText(255),
  attributeName: z.string().trim().min(1, 'Attribute name is required').max(100),
  attributeValue: z.string().trim().min(1, 'Attribute value is required').max(255),
  priceAdjustment: z.coerce.number().min(-100000000).max(100000000).default(0),
  priceOverride: nullableMoney,
  stockQuantity: z.coerce.number().int().default(0),
  trackStock: z.boolean().default(true),
  sortOrder: sortOrder.default(0),
  imageFile: imageKey.nullable().optional(),
});

const imageInput = z.object({
  file: imageKey,
  alt: z.string().trim().max(255).default(''),
  sortOrder: sortOrder.default(0),
  isPrimary: z.boolean().default(false),
});

const attributeInput = z.object({
  key: z.string().trim().min(1).max(100),
  value: z.string().trim().min(1).max(255),
  sortOrder: sortOrder.default(0),
});

const faqInput = z.object({
  question: z.string().trim().min(1).max(255),
  answer: z.string().trim().min(1).max(10000),
  sortOrder: sortOrder.default(0),
  libraryId: objectId.nullable().optional(),
});

const flashInput = z.object({
  enabled: z.boolean().default(false),
  price: nullableMoney,
  startsAt: nullableDate,
  endsAt: nullableDate,
});

const base = z.object({
  name: z.string().trim().min(1, 'Name is required').max(255),
  slug: z.string().trim().max(255).optional(),
  categoryId: objectId,
  extraCategoryIds: z.array(objectId).max(20).default([]),
  tags: z.array(z.string().trim().min(1).max(50)).max(30).default([]),

  basePrice: money,
  discountPrice: nullableMoney,
  flash: flashInput.optional(),

  isFreeShipping: z.boolean().default(false),
  weightGrams: z.union([z.null(), z.coerce.number().int().min(0).max(1000000)]).optional(),

  shortDescription: nullableText(2000),
  description: nullableText(200000),
  metaTitle: nullableText(255),
  metaDescription: nullableText(1000),
  metaKeywords: nullableText(1000),
  ogImage: imageKey.nullable().optional(),

  isActive: z.boolean().default(true),
  hasLandingPage: z.boolean().default(false),
  status: z.enum(['draft', 'published', 'archived']).default('published'),
  isFeatured: z.boolean().default(false),

  stockQuantity: z.coerce.number().int().default(0),
  lowStockThreshold: z.coerce.number().int().min(0).default(5),
  trackStock: z.boolean().default(true),
  sortOrder: sortOrder.default(0),

  attributes: z.array(attributeInput).max(50).default([]),
  variants: z.array(variantInput).max(200).default([]),
  images: z.array(imageInput).max(20).default([]),
  faqs: z.array(faqInput).max(50).default([]),
});

function checkPricing(value, ctx) {
  if (value.basePrice != null && value.discountPrice != null && value.discountPrice > value.basePrice) {
    ctx.addIssue({ code: 'custom', path: ['discountPrice'], message: 'Discount price cannot be higher than the regular price' });
  }

  const flash = value.flash;
  if (flash?.enabled) {
    if (flash.price == null) ctx.addIssue({ code: 'custom', path: ['flash', 'price'], message: 'Flash price is required' });
    if (!flash.endsAt) ctx.addIssue({ code: 'custom', path: ['flash', 'endsAt'], message: 'Flash sale end time is required' });
    if (flash.startsAt && flash.endsAt && flash.endsAt <= flash.startsAt) {
      ctx.addIssue({ code: 'custom', path: ['flash', 'endsAt'], message: 'End time must be after the start time' });
    }
  }
}

export const createProductSchema = { body: base.superRefine(checkPricing) };
// Partial update: omitted fields are left untouched (defaults are not applied).
export const updateProductSchema = { body: base.partial().superRefine(checkPricing) };

export const checkSkuSchema = {
  body: z.object({
    sku: z.string().trim().min(1).max(100),
    excludeProductId: objectId.optional(),
  }),
};

export const bulkSchema = {
  body: z.object({
    action: z.enum(['activate', 'deactivate', 'feature', 'unfeature', 'delete']),
    ids: z.array(objectId).min(1).max(200),
  }),
};

export const adminProductQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).optional(),
  status: z.enum(['draft', 'published', 'archived']).optional(),
  category: objectId.optional(),
  isActive: boolish.optional(),
  isFeatured: boolish.optional(),
  stock: z.enum(['in', 'low', 'out']).optional(),
  sort: z.enum(['createdAt', 'name', 'basePrice', 'stockQuantity', 'sortOrder']).default('createdAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
});

export const publicProductQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(60).default(20),
  search: z.string().trim().max(100).optional(),
  category: z.string().trim().max(255).optional(), // category slug
  tag: z.string().trim().max(50).optional(),
  featured: boolish.optional(),
  flash: boolish.optional(),
  inStock: boolish.optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  onSale: boolish.optional(), // discounted products only
  minRating: z.coerce.number().min(0).max(5).optional(), // average rating of at least
  sort: z.enum(['featured', 'newest', 'price_asc', 'price_desc', 'top_rated', 'ending_soon', 'name']).default('featured'),
});

export const slugParams = z.object({ slug: z.string().trim().min(1).max(255) });
