import { Router } from 'express';
import * as controller from './devices.controller.js';

const adminRoutes = Router();

// Like Laravel's /admin/device-tokens: any signed-in admin, whatever their role.
// Every query is scoped to req.user.
adminRoutes.post('/', controller.store);
adminRoutes.delete('/', controller.destroy);
adminRoutes.post('/test', controller.test);

export { adminRoutes };