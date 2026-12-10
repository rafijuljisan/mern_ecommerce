import { Router } from 'express';
import { requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { idParams } from '../../validators/common.js';
import * as controller from './customers.controller.js';
import {
  addressParams,
  addressSchema,
  customerListSchema,
  customerOrdersSchema,
  updateCustomerSchema,
} from './customers.schema.js';

/** Mounted at /api/admin/customers. */
export const adminRoutes = Router();

const canView = requirePermission('customers.view');
const canEdit = requirePermission('customers.edit');

adminRoutes.get('/', canView, validate(customerListSchema), controller.list);
adminRoutes.get('/stats', canView, controller.stats);
adminRoutes.get('/:id', canView, validate({ params: idParams }), controller.show);
adminRoutes.get('/:id/orders', canView, validate({ params: idParams, ...customerOrdersSchema }), controller.orders);
adminRoutes.put('/:id', canEdit, validate({ params: idParams, ...updateCustomerSchema }), controller.update);
adminRoutes.delete('/:id', requirePermission('customers.delete'), validate({ params: idParams }), controller.remove);

adminRoutes.post('/:id/addresses', canEdit, validate({ params: idParams, ...addressSchema }), controller.createAddress);
adminRoutes.put('/:id/addresses/:addressId', canEdit, validate({ params: addressParams, ...addressSchema }), controller.updateAddress);
adminRoutes.post('/:id/addresses/:addressId/default', canEdit, validate({ params: addressParams }), controller.setDefaultAddress);
adminRoutes.delete('/:id/addresses/:addressId', canEdit, validate({ params: addressParams }), controller.deleteAddress);