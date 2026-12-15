import { z } from 'zod';

export const forgotPasswordSchema = {
  body: z.object({
    email: z.string().trim().toLowerCase().email('Enter a valid email'),
  }),
};
