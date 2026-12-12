import { Router } from 'express';
import { requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import * as controller from './loginAttempts.controller.js';
import { listAttemptsSchema } from './loginAttempts.schema.js';

/** Mounted at /api/admin/login-attempts. Laravel gate: settings.view. */
export const adminRoutes = Router();

adminRoutes.get('/', requirePermission('settings.view'), validate(listAttemptsSchema), controller.list);
adminRoutes.get('/summary', requirePermission('settings.view'), controller.summary);