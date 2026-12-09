import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { requirePermission } from '../../middleware/auth.js';
import { idParams } from '../../validators/common.js';
import {
  adminListQuery,
  createCategorySchema,
  publicTreeQuery,
  reorderCategoriesSchema,
  updateCategorySchema,
} from './categories.schema.js';
import * as controller from './categories.controller.js';

export const publicRoutes = Router();
publicRoutes.get('/', validate({ query: publicTreeQuery }), controller.publicTree);

export const adminRoutes = Router();
adminRoutes.get('/', requirePermission('categories.view'), validate({ query: adminListQuery }), controller.list);
adminRoutes.post('/', requirePermission('categories.create'), validate(createCategorySchema), controller.create);
// Registered before '/:id' so "reorder" is never read as an id.
adminRoutes.put('/reorder', requirePermission('categories.edit'), validate(reorderCategoriesSchema), controller.reorder);
adminRoutes.get('/:id', requirePermission('categories.view'), validate({ params: idParams }), controller.get);
adminRoutes.put(
  '/:id',
  requirePermission('categories.edit'),
  validate({ params: idParams, ...updateCategorySchema }),
  controller.update
);
adminRoutes.delete('/:id', requirePermission('categories.delete'), validate({ params: idParams }), controller.remove);
