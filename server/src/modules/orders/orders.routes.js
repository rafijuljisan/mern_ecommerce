import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { requirePermission } from '../../middleware/auth.js';
import { idParams } from '../../validators/common.js';
import { addNoteSchema, adminOrderQuery, changeStatusSchema, confirmationsQuery } from './orders.schema.js';
import * as controller from './orders.controller.js';
import * as createController from './orders.create.controller.js';
import { adminOrderSchema, productSearchQuery, shippingQuoteSchema } from './orders.create.schema.js';

export const adminRoutes = Router();

adminRoutes.get('/', requirePermission('orders.view'), validate({ query: adminOrderQuery }), controller.list);

// Fixed paths must be declared before "/:id".
adminRoutes.get('/stats', requirePermission('orders.view'), controller.stats);
adminRoutes.get(
  '/confirmations',
  requirePermission('orders.confirmations'),
  validate({ query: confirmationsQuery }),
  controller.confirmations
);

// Manual order form helpers (create / "Add product" picker / shipping quote)
adminRoutes.post('/', requirePermission('orders.edit'), validate(adminOrderSchema), createController.create);
adminRoutes.get('/form-options', requirePermission('orders.edit'), createController.options);
adminRoutes.get('/form-products', requirePermission('orders.edit'), validate({ query: productSearchQuery }), createController.products);
adminRoutes.post('/shipping-quote', requirePermission('orders.edit'), validate(shippingQuoteSchema), createController.shippingQuote);

adminRoutes.get('/:id', requirePermission('orders.view'), validate({ params: idParams }), controller.get);
adminRoutes.get('/:id/reorder-draft', requirePermission('orders.edit'), validate({ params: idParams }), createController.reorderDraft);
adminRoutes.post(
  '/:id/status',
  requirePermission('orders.edit'),
  validate({ params: idParams, ...changeStatusSchema }),
  controller.changeStatus
);
adminRoutes.post(
  '/:id/notes',
  requirePermission('orders.notes'),
  validate({ params: idParams, ...addNoteSchema }),
  controller.addNote
);