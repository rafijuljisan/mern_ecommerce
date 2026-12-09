import { z } from 'zod';
import { boolish, imageKey, objectId, sortOrder } from '../../validators/common.js';

const text = (max) => z.string().trim().max(max).nullable().optional();

const base = z.object({
  parentId: objectId.nullable().optional(),
  name: z.string().trim().min(1, 'Name is required').max(255),
  slug: z.string().trim().max(255).optional(),
  image: imageKey.nullable().optional(),
  metaTitle: text(255),
  metaDescription: text(1000),
  ogImage: imageKey.nullable().optional(),
  isActive: z.boolean().optional(),
  showOnMenu: z.boolean().optional(),
  sortOrder: sortOrder.optional(),
});

export const createCategorySchema = { body: base };
export const updateCategorySchema = { body: base.partial() };

export const adminListQuery = z.object({
  search: z.string().trim().max(100).optional(),
  isActive: boolish.optional(),
});

export const publicTreeQuery = z.object({ menu: boolish.optional() });

/** `ids` is the new order of the categories under `parentId` (null = top level). */
export const reorderCategoriesSchema = {
  body: z.object({
    parentId: objectId.nullable().optional(),
    ids: z.array(objectId).min(1, 'Nothing to reorder').max(500),
  }),
};
