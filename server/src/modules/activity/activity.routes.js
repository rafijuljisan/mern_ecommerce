import { Router } from 'express';
import { requirePermission } from '../../middleware/auth.js';
import * as controller from './activity.controller.js';

const adminRoutes = Router();

// Laravel: can:settings.view
adminRoutes.use(requirePermission('settings.view'));

adminRoutes.get('/filters', controller.filters);
adminRoutes.get('/', controller.list);

export { adminRoutes };