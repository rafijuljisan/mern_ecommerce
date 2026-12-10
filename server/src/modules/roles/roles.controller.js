import { asyncHandler } from '../../utils/asyncHandler.js';
import * as rolesService from './roles.service.js';

export const list = asyncHandler(async (_req, res) => {
  res.json({ success: true, data: await rolesService.listRoles() });
});

export const catalog = asyncHandler(async (_req, res) => {
  res.json({ success: true, data: rolesService.permissionCatalog() });
});

export const show = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await rolesService.getRole(req.params.id) });
});

export const create = asyncHandler(async (req, res) => {
  const role = await rolesService.createRole(req.body);
  res.status(201).json({ success: true, message: `Role "${role.name}" created`, data: role });
});

export const update = asyncHandler(async (req, res) => {
  const role = await rolesService.updateRole(req.params.id, req.body);
  res.json({ success: true, message: 'Role updated', data: role });
});

export const remove = asyncHandler(async (req, res) => {
  const { name, detachedUsers } = await rolesService.deleteRole(req.params.id);
  const message = detachedUsers
    ? `Role "${name}" deleted. ${detachedUsers} user(s) no longer have a role.`
    : `Role "${name}" deleted.`;

  res.json({ success: true, message, data: { detachedUsers } });
});