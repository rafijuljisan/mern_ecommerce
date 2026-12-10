import { Router } from 'express';
import { requirePermission } from '../../middleware/auth.js';
import * as controller from './conversions.controller.js';

const adminRoutes = Router();

// Laravel: can:dashboard.view (view and re-send alike).
adminRoutes.use(requirePermission('dashboard.view'));

// Static paths are declared before /:id.
adminRoutes.get('/summary', controller.summary);
adminRoutes.get('/', controller.list);
adminRoutes.post('/resend-failed', controller.resendFailed);
adminRoutes.post('/resend', controller.resend);
adminRoutes.get('/:id', controller.show);

export { adminRoutes };