import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { requirePermission } from '../../middleware/auth.js';
import { idParams } from '../../validators/common.js';
import {
  adminProductQuery,
  bulkSchema,
  checkSkuSchema,
  createProductSchema,
  publicProductQuery,
  slugParams,
  updateProductSchema,
} from './products.schema.js';
import * as controller from './products.controller.js';

export const publicRoutes = Router();
publicRoutes.get('/', validate({ query: publicProductQuery }), controller.publicList);
publicRoutes.get('/:slug', validate({ params: slugParams }), controller.publicDetail);

export const adminRoutes = Router();
adminRoutes.get('/', requirePermission('products.view'), validate({ query: adminProductQuery }), controller.list);
adminRoutes.post('/', requirePermission('products.create'), validate(createProductSchema), controller.create);

// Fixed paths must be declared before "/:id".
adminRoutes.post('/check-sku', requirePermission('products.view'), validate(checkSkuSchema), controller.checkSku);
adminRoutes.post('/bulk', requirePermission('products.edit'), validate(bulkSchema), controller.bulk);

adminRoutes.get('/:id', requirePermission('products.view'), validate({ params: idParams }), controller.get);
adminRoutes.put(
  '/:id',
  requirePermission('products.edit'),
  validate({ params: idParams, ...updateProductSchema }),
  controller.update
);
adminRoutes.post('/:id/toggle-active', requirePermission('products.edit'), validate({ params: idParams }), controller.toggleActive);
adminRoutes.post('/:id/toggle-featured', requirePermission('products.edit'), validate({ params: idParams }), controller.toggleFeatured);
adminRoutes.delete('/:id', requirePermission('products.delete'), validate({ params: idParams }), controller.remove);
