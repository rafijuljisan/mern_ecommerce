import { Router } from 'express';
import { requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { idParams } from '../../validators/common.js';
import * as controller from './roles.controller.js';
import { createRoleSchema, updateRoleSchema } from './roles.schema.js';

/** Mounted at /api/admin/roles. */
export const adminRoutes = Router();

adminRoutes.get('/', requirePermission('roles.view'), controller.list);
adminRoutes.get('/permissions', requirePermission('roles.view'), controller.catalog);
adminRoutes.get('/:id', requirePermission('roles.view'), validate({ params: idParams }), controller.show);
adminRoutes.post('/', requirePermission('roles.create'), validate(createRoleSchema), controller.create);
adminRoutes.put('/:id', requirePermission('roles.edit'), validate({ params: idParams, ...updateRoleSchema }), controller.update);
adminRoutes.delete('/:id', requirePermission('roles.delete'), validate({ params: idParams }), controller.remove);