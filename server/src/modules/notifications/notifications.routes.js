import { Router } from 'express';
import * as controller from './notifications.controller.js';

const adminRoutes = Router();

// Same as Laravel's bell: any signed-in admin, no extra permission.
// Every query is scoped to req.user, so one admin can never touch another's notifications.
// Static paths are declared before /:id/read.
adminRoutes.get('/', controller.list);
adminRoutes.get('/unread-count', controller.unreadCount);
adminRoutes.post('/read-all', controller.markAllRead);
adminRoutes.delete('/', controller.clearAll);
adminRoutes.patch('/:id/read', controller.markRead);

export { adminRoutes };