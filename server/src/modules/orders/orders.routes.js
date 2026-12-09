import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { requirePermission } from '../../middleware/auth.js';
import { idParams } from '../../validators/common.js';
import { addNoteSchema, adminOrderQuery, changeStatusSchema, confirmationsQuery } from './orders.schema.js';
import * as controller from './orders.controller.js';
import * as createController from './orders.create.controller.js';
import { adminOrderSchema, productSearchQuery, shippingQuoteSchema } from './orders.create.schema.js';
import * as courierController from './orders.courier.controller.js';
import {
  bookCourierSchema,
  carrybeeCityParams,
  carrybeeZoneParams,
  pickupRequestSchema,
  returnRequestSchema,
} from './orders.courier.schema.js';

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

// Steadfast pickup + Carrybee location pickers (fixed paths)
adminRoutes.get('/pickup/status', requirePermission('orders.view'), courierController.pickupStatus);
adminRoutes.post(
  '/pickup/request',
  requirePermission('orders.edit'),
  validate(pickupRequestSchema),
  courierController.requestPickup
);
adminRoutes.get('/carrybee/cities', requirePermission('orders.edit'), courierController.carrybeeCitiesList);
adminRoutes.get(
  '/carrybee/cities/:cityId/zones',
  requirePermission('orders.edit'),
  validate({ params: carrybeeCityParams }),
  courierController.carrybeeZonesList
);
adminRoutes.get(
  '/carrybee/cities/:cityId/zones/:zoneId/areas',
  requirePermission('orders.edit'),
  validate({ params: carrybeeZoneParams }),
  courierController.carrybeeAreasList
);

// Courier booking, sync and return requests for one order
adminRoutes.get(
  '/:id/courier/options',
  requirePermission('orders.edit'),
  validate({ params: idParams }),
  courierController.options
);
adminRoutes.post(
  '/:id/courier/book',
  requirePermission('orders.edit'),
  validate({ params: idParams, ...bookCourierSchema }),
  courierController.book
);
adminRoutes.post(
  '/:id/courier/sync',
  requirePermission('orders.edit'),
  validate({ params: idParams }),
  courierController.sync
);
adminRoutes.post(
  '/:id/return-request',
  requirePermission('orders.edit'),
  validate({ params: idParams, ...returnRequestSchema }),
  courierController.requestReturn
);
adminRoutes.post(
  '/:id/return-request/sync',
  requirePermission('orders.edit'),
  validate({ params: idParams }),
  courierController.syncReturn
);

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
