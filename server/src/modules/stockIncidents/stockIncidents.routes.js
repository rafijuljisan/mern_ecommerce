import { Router } from 'express';
import { requirePermission } from '../../middleware/auth.js';
import * as controller from './stockIncidents.controller.js';

const adminRoutes = Router();

// Laravel: stock-incidents.view / create / claim / reverse.
adminRoutes.use(requirePermission('stock-incidents.view'));

// Static paths are declared before the /:id routes.
adminRoutes.get('/options', controller.options);
adminRoutes.get('/order-lookup', requirePermission('stock-incidents.create'), controller.orderLookup);
adminRoutes.get('/product-search', requirePermission('stock-incidents.create'), controller.productSearch);
adminRoutes.get('/', controller.list);
adminRoutes.post('/', requirePermission('stock-incidents.create'), controller.record);

adminRoutes.post('/:id/claim', requirePermission('stock-incidents.claim'), controller.fileClaim);
adminRoutes.post('/:id/claim/payments', requirePermission('stock-incidents.claim'), controller.recordPayment);
adminRoutes.post('/:id/claim/reject', requirePermission('stock-incidents.claim'), controller.rejectClaim);
adminRoutes.post('/:id/reverse', requirePermission('stock-incidents.reverse'), controller.reverse);

export { adminRoutes };