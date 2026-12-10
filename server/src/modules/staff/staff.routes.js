import { Router } from 'express';
import { requirePermission, requireSuperAdmin } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { idParams } from '../../validators/common.js';
import * as controller from './staff.controller.js';
import {
  changeRoleSchema,
  inviteStaffSchema,
  staffListSchema,
  superAdminSchema,
  updateProfileSchema,
} from './staff.schema.js';

/**
 * Mounted at /api/admin/staff.
 * Viewing needs settings.view (Laravel route gate); every change needs a super admin.
 */
export const adminRoutes = Router();

const byId = (schema = {}) => validate({ params: idParams, ...schema });

adminRoutes.get('/', requirePermission('settings.view'), validate(staffListSchema), controller.list);
adminRoutes.post('/', requireSuperAdmin, validate(inviteStaffSchema), controller.invite);
adminRoutes.put('/:id/profile', requireSuperAdmin, byId(updateProfileSchema), controller.updateProfile);
adminRoutes.put('/:id/role', requireSuperAdmin, byId(changeRoleSchema), controller.changeRole);
adminRoutes.put('/:id/super-admin', requireSuperAdmin, byId(superAdminSchema), controller.setSuperAdmin);
adminRoutes.post('/:id/revoke', requireSuperAdmin, byId(), controller.revoke);
adminRoutes.post('/:id/password-link', requireSuperAdmin, byId(), controller.passwordLink);
adminRoutes.delete('/:id', requireSuperAdmin, byId(), controller.remove);