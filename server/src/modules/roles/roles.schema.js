import { z } from 'zod';
import { ALL_PERMISSIONS } from '../../config/permissions.js';

const KNOWN = new Set(ALL_PERMISSIONS);

const permissionList = z
  .array(z.string().trim())
  .max(ALL_PERMISSIONS.length * 2)
  .superRefine((list, ctx) => {
    const unknown = list.filter((permission) => !KNOWN.has(permission));
    if (unknown.length) {
      ctx.addIssue({ code: 'custom', message: `Unknown permission(s): ${unknown.slice(0, 5).join(', ')}` });
    }
  })
  // Same order as the permission catalogue, without duplicates.
  .transform((list) => {
    const chosen = new Set(list);
    return ALL_PERMISSIONS.filter((permission) => chosen.has(permission));
  });

const name = z
  .string()
  .trim()
  .min(2, 'The role name must be at least 2 characters')
  .max(100, 'The role name is too long');

const description = z.union([z.null(), z.string().trim().max(255, 'The description is too long')]).optional();

export const createRoleSchema = {
  body: z.object({ name, description, permissions: permissionList.default([]) }),
};

export const updateRoleSchema = {
  body: z.object({ name: name.optional(), description, permissions: permissionList.optional() }),
};