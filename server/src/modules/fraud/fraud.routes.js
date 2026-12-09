import { Router } from 'express';
import { requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { idParams } from '../../validators/common.js';
import * as controller from './fraud.controller.js';
import { createSchema, listQuery } from './fraud.schema.js';

export const adminRoutes = Router();

// Laravel: the page needs settings.view. Changing the lists needs settings.edit here (Laravel had no extra check).
adminRoutes.get('/', requirePermission('settings.view'), validate({ query: listQuery }), controller.list);
adminRoutes.post('/', requirePermission('settings.edit'), validate(createSchema), controller.create);
adminRoutes.delete('/:id', requirePermission('settings.edit'), validate({ params: idParams }), controller.remove);