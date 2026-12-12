import { z } from 'zod';
import { listQuery } from '../../validators/common.js';

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD');

export const listAttemptsSchema = {
  query: listQuery.extend({
    status: z.enum(['success', 'failed', 'locked']).optional(),
    channel: z.enum(['web', 'mobile']).optional(),
    from: day.optional(),
    to: day.optional(),
  }),
};