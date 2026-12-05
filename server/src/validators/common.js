import { z } from 'zod';

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
export const idParams = z.object({ id: objectId });

/** Accepts true/false booleans as well as "true"/"false" strings (query strings). */
export const boolish = z.union([z.boolean(), z.enum(['true', 'false']).transform((v) => v === 'true')]);

/** Reference to an uploaded image, e.g. "products/3f2a...(32 hex)". */
export const imageKey = z.string().regex(/^[a-z]+\/[a-f0-9]{32}$/, 'Invalid image reference');

export const money = z.coerce.number().min(0, 'Must be 0 or more').max(100000000);
export const nullableMoney = z.union([z.null(), money]).optional();
export const sortOrder = z.coerce.number().int().min(0).max(1000000);

export const listQuery = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    search: z.string().trim().max(100).optional(),
    sort: z.string().trim().max(50).optional(),
    order: z.enum(['asc', 'desc']).optional(),
    isActive: boolish.optional(),
  })
  .passthrough();
