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

const linkToken = z.string().trim().min(20, 'Invalid link').max(200, 'Invalid link');

export const passwordTokenParams = {
  params: z.object({ token: linkToken }),
};

export const twoFactorChallengeSchema = {
  body: z
    .object({
      challengeToken: z.string().trim().min(20, 'Invalid sign-in session').max(1000),
      code: z.string().trim().max(20).optional(),
      recoveryCode: z.string().trim().max(40).optional(),
    })
    .refine((value) => value.code || value.recoveryCode, { path: ['code'], message: 'Enter your authentication code' }),
};

export const passwordSetupSchema = {
  body: z.object({
    token: linkToken,
    password: z.string().min(8, 'Password must be at least 8 characters').max(128, 'Password is too long'),
  }),
};
