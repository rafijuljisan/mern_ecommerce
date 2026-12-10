import { z } from 'zod';
import { imageKey, listQuery, objectId } from '../../validators/common.js';

const name = z.string().trim().min(1, 'Name is required').max(255, 'Name is too long');
const email = z.string().trim().toLowerCase().email('Enter a valid email').max(255, 'Email is too long');
const roleId = z.union([z.null(), objectId]);
const avatar = imageKey.refine((value) => value.startsWith('avatars/'), 'Invalid profile image');

export const staffListSchema = { query: listQuery };

export const inviteStaffSchema = {
  body: z.object({
    name,
    email,
    roleId: roleId.default(null),
    isAdmin: z.boolean().default(false),
    avatar: z.union([z.null(), avatar]).default(null),
  }),
};

export const updateProfileSchema = {
  body: z.object({
    name,
    email,
    avatar: z.union([z.null(), avatar]).optional(), // omitted = unchanged, null = remove
  }),
};

export const changeRoleSchema = { body: z.object({ roleId }) };

export const superAdminSchema = { body: z.object({ isAdmin: z.boolean() }) };