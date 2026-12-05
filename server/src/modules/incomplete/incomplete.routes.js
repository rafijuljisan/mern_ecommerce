import express, { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { validate } from '../../middleware/validate.js';
import { requirePermission } from '../../middleware/auth.js';
import { idParams } from '../../validators/common.js';
import { adminOrderSchema } from '../orders/orders.create.schema.js';
import { confirmIncomplete } from '../orders/orders.create.controller.js';
import { callStatusSchema, incompleteListQuery } from './incomplete.schema.js';
import * as controller from './incomplete.controller.js';

/* ---------------------- public: abandoned-checkout capture ---------------------- */
export const publicRoutes = Router();

publicRoutes.post(
  '/autosave',
  rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: 'draft-7', legacyHeaders: false }),
  // navigator.sendBeacon() often posts text/plain; JSON bodies are already parsed globally.
  express.text({ type: 'text/plain', limit: '100kb' }),
  controller.autosave
);

/* ------------------------------ admin: lead handling ----------------------------- */
export const adminRoutes = Router();

adminRoutes.get('/', requirePermission('orders.view'), validate({ query: incompleteListQuery }), controller.list);
adminRoutes.get('/call-statuses', requirePermission('orders.view'), controller.callStatuses);
adminRoutes.get('/export', requirePermission('orders.view'), validate({ query: incompleteListQuery }), controller.exportCsv);
adminRoutes.get('/:id', requirePermission('orders.view'), validate({ params: idParams }), controller.get);
adminRoutes.patch(
  '/:id/call-status',
  requirePermission('orders.edit'),
  validate({ params: idParams, ...callStatusSchema }),
  controller.updateCallStatus
);
adminRoutes.post('/:id/abandon', requirePermission('orders.edit'), validate({ params: idParams }), controller.abandon);
adminRoutes.post(
  '/:id/confirm',
  requirePermission('orders.edit'),
  validate({ params: idParams, ...adminOrderSchema }),
  confirmIncomplete
);
adminRoutes.delete('/:id', requirePermission('orders.edit'), validate({ params: idParams }), controller.remove);