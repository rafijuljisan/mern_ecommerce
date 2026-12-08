import { Router } from 'express';
import { requirePermission } from '../../middleware/auth.js';
import * as controller from './dashboard.controller.js';

/** Mounted under /api/admin/dashboard (authenticate + requireAdmin are applied by the admin router). */
export const adminRoutes = Router();

adminRoutes.get('/', requirePermission('dashboard.view'), controller.show);