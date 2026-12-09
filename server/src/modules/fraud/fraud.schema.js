import { z } from 'zod';

const blank = (value) => (value === '' || value === null ? undefined : value);

export const listQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.preprocess(blank, z.string().trim().max(100).optional()),
  listType: z.preprocess(blank, z.enum(['blacklist', 'whitelist']).optional()),
});

export const createSchema = {
  body: z.object({
    type: z.enum(['phone', 'address']),
    value: z.string().trim().min(1, 'Enter a value').max(255),
    listType: z.enum(['blacklist', 'whitelist']),
    reason: z.preprocess(blank, z.string().trim().max(255).optional()),
  }),
};