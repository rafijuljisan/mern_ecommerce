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
import * as actionsController from './orders.actions.controller.js';
import {
  cancelCarrybeeSchema,
  customerSchema,
  directDeliverySchema,
  paymentStatusSchema,
  trackingSchema,
  trafficSourceSchema,
  updateItemsSchema,
} from './orders.actions.schema.js';
import * as bulkController from './orders.bulk.controller.js';
import {
  bulkDispatchSchema,
  bulkIdsSchema,
  bulkStatusSchema,
  bulkSyncSchema,
  labelsSchema,
} from './orders.bulk.schema.js';
import * as fraudController from './orders.fraud.controller.js';
import { cancelAndFlagSchema, markFraudSchema } from './orders.fraud.schema.js';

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

// Order page actions (fixed path first)
adminRoutes.get('/traffic-sources', requirePermission('orders.edit'), actionsController.trafficSources);

adminRoutes.post(
  '/:id/release-hold',
  requirePermission('orders.edit'),
  validate({ params: idParams }),
  actionsController.releaseHold
);
adminRoutes.post(
  '/:id/release-schedule',
  requirePermission('orders.edit'),
  validate({ params: idParams }),
  actionsController.releaseSchedule
);
adminRoutes.patch(
  '/:id/payment-status',
  requirePermission('orders.edit'),
  validate({ params: idParams, ...paymentStatusSchema }),
  actionsController.updatePaymentStatus
);
adminRoutes.patch(
  '/:id/customer',
  requirePermission('orders.edit'),
  validate({ params: idParams, ...customerSchema }),
  actionsController.updateCustomer
);
adminRoutes.patch(
  '/:id/tracking',
  requirePermission('orders.edit'),
  validate({ params: idParams, ...trackingSchema }),
  actionsController.updateTracking
);
adminRoutes.patch(
  '/:id/traffic-source',
  requirePermission('orders.edit'),
  validate({ params: idParams, ...trafficSourceSchema }),
  actionsController.updateTrafficSource
);
adminRoutes.post(
  '/:id/direct-delivery',
  requirePermission('orders.edit'),
  validate({ params: idParams, ...directDeliverySchema }),
  actionsController.markDirectDelivery
);
adminRoutes.post(
  '/:id/direct-delivery/undo',
  requirePermission('orders.edit'),
  validate({ params: idParams }),
  actionsController.revertDirectDelivery
);
adminRoutes.put(
  '/:id/items',
  requirePermission('orders.edit'),
  validate({ params: idParams, ...updateItemsSchema }),
  actionsController.updateItems
);
adminRoutes.post(
  '/:id/courier/cancel',
  requirePermission('orders.edit'),
  validate({ params: idParams, ...cancelCarrybeeSchema }),
  actionsController.cancelCarrybeeParcel
);

// Export, labels and bulk actions (fixed paths, so they never clash with /:id)
adminRoutes.get('/export', requirePermission('orders.view'), validate({ query: adminOrderQuery }), bulkController.exportCsv);
adminRoutes.post('/labels', requirePermission('orders.view'), validate(labelsSchema), bulkController.labels);
adminRoutes.get('/steadfast/locations', requirePermission('orders.edit'), bulkController.steadfastLocations);
adminRoutes.post('/bulk/status', requirePermission('orders.edit'), validate(bulkStatusSchema), bulkController.bulkStatus);
adminRoutes.post('/bulk/mark-paid', requirePermission('orders.edit'), validate(bulkIdsSchema), bulkController.bulkMarkPaid);
adminRoutes.post('/bulk/sync-courier', requirePermission('orders.edit'), validate(bulkSyncSchema), bulkController.bulkSyncCourier);
adminRoutes.post('/bulk/dispatch', requirePermission('orders.edit'), validate(bulkDispatchSchema), bulkController.bulkDispatch);

adminRoutes.get('/:id/invoice', requirePermission('orders.view'), validate({ params: idParams }), bulkController.invoice);

// Fraud tools, IP location and the Meta / TikTok purchase event
adminRoutes.post('/bulk/confirm-purchase', requirePermission('orders.edit'), validate(bulkIdsSchema), fraudController.bulkConfirmPurchase);
adminRoutes.get('/:id/ip-location', requirePermission('orders.view'), validate({ params: idParams }), fraudController.ipLocation);
adminRoutes.post('/:id/fraud/check', requirePermission('orders.edit'), validate({ params: idParams }), fraudController.runFraudCheck);
adminRoutes.post('/:id/steadfast-check', requirePermission('orders.edit'), validate({ params: idParams }), fraudController.recheckSteadfast);
adminRoutes.post(
  '/:id/fraud/mark-fraud',
  requirePermission('orders.edit'),
  validate({ params: idParams, ...markFraudSchema }),
  fraudController.markAsFraud
);
adminRoutes.post('/:id/fraud/mark-safe', requirePermission('orders.edit'), validate({ params: idParams }), fraudController.markAsSafe);
adminRoutes.post('/:id/fraud/clear-flag', requirePermission('orders.edit'), validate({ params: idParams }), fraudController.clearFlag);
adminRoutes.post(
  '/:id/fraud/cancel-and-flag',
  requirePermission('orders.edit'),
  validate({ params: idParams, ...cancelAndFlagSchema }),
  fraudController.cancelAndFlag
);
adminRoutes.post('/:id/purchase/confirm', requirePermission('orders.edit'), validate({ params: idParams }), fraudController.confirmPurchase);
adminRoutes.post('/:id/purchase/resend', requirePermission('orders.edit'), validate({ params: idParams }), fraudController.resendPurchase);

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
