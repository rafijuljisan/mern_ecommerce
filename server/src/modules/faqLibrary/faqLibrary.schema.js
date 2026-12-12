import { z } from 'zod';

const base = z.object({
  question: z.string().trim().min(1, 'The question is required').max(255),
  answer: z.string().trim().min(1, 'The answer is required').max(5000),
});

export const createFaqSchema = { body: base };
export const updateFaqSchema = { body: base.partial() };

export const faqLibraryQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).optional(),
  sort: z.enum(['question', 'createdAt', 'updatedAt']).default('question'),
  order: z.enum(['asc', 'desc']).default('asc'),
});
