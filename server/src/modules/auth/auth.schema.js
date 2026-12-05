import { z } from 'zod';

// Bangladeshi mobile: 01XXXXXXXXX (optionally prefixed with +88 / 88)
const bdPhone = z
  .string()
  .trim()
  .regex(/^(?:\+?88)?01[3-9]\d{8}$/, 'Enter a valid Bangladeshi mobile number');

export const registerSchema = {
  body: z.object({
    name: z.string().trim().min(2, 'Name is too short').max(100),
    email: z.string().trim().toLowerCase().email('Enter a valid email'),
    phone: bdPhone.optional(),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  }),
};

export const loginSchema = {
  body: z.object({
    email: z.string().trim().toLowerCase().email('Enter a valid email'),
    password: z.string().min(1, 'Password is required'),
  }),
};
