import { Router } from 'express';
import { z } from 'zod';
import { requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import * as controller from './search.controller.js';

/** Mounted under /api/admin/search (authenticate + requireAdmin are applied by the admin router). */
export const adminRoutes = Router();

const searchQuery = z.object({
  q: z.string().trim().min(2, 'Type at least 2 characters').max(100),
});

// Passes with any one of these; the service then only searches the sections the user may see.
adminRoutes.get(
  '/',
  requirePermission(
    'orders.view',
    'products.view',
    'customers.view',
    'categories.view',
    'coupons.view',
    'settings.view'
  ),
  validate({ query: searchQuery }),
  controller.search
);