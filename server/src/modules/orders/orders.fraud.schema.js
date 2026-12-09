import { z } from 'zod';

export const markFraudSchema = {
  body: z.object({ blacklistPhone: z.boolean().default(true) }),
};

export const cancelAndFlagSchema = {
  body: z.object({
    reason: z.string().trim().min(3, 'A cancel reason of at least 3 characters is required').max(255),
  }),
};