import { z } from 'zod';
import { objectId } from '../../validators/common.js';

const blankToNull = (v) => (typeof v === 'string' ? (v.trim() === '' ? null : v.trim()) : v);

export const profileSchema = {
  body: z.object({
    name: z.string().trim().min(1, 'Name is required').max(255),
    email: z.string().trim().toLowerCase().email('Enter a valid email address').max(255),
    phone: z.preprocess(blankToNull, z.string().max(30).nullable().optional()),
  }),
};

const newPassword = z.string().min(8, 'Password must be at least 8 characters').max(128);

export const changePasswordSchema = {
  body: z
    .object({
      currentPassword: z.string().min(1, 'Current password is required'),
      newPassword,
      newPasswordConfirmation: z.string(),
    })
    .refine((v) => v.newPassword === v.newPasswordConfirmation, {
      path: ['newPasswordConfirmation'],
      message: 'The password confirmation does not match.',
    }),
};

export const setPasswordSchema = {
  body: z
    .object({ newPassword, newPasswordConfirmation: z.string() })
    .refine((v) => v.newPassword === v.newPasswordConfirmation, {
      path: ['newPasswordConfirmation'],
      message: 'The password confirmation does not match.',
    }),
};

export const addressSchema = {
  body: z.object({
    label: z.enum(['Home', 'Work', 'Other']),
    recipientName: z.string().trim().min(1, 'Recipient name is required').max(255),
    phone: z.string().trim().min(1, 'Phone is required').max(30),
    address: z.string().trim().min(1, 'Address is required').max(500),
    city: z.string().trim().min(1, 'City is required').max(100),
    postalCode: z.preprocess(blankToNull, z.string().max(20).nullable().optional()),
    isDefault: z.boolean().default(false),
  }),
};

export const productParams = z.object({ productId: objectId });

export const deletionSchema = { body: z.object({ confirmText: z.string() }) };