import { asyncHandler } from '../../utils/asyncHandler.js';
import * as staffService from './staff.service.js';

export const list = asyncHandler(async (req, res) => {
  const { items, meta } = await staffService.listStaff(req.query);
  res.json({ success: true, data: items, meta });
});

export const invite = asyncHandler(async (req, res) => {
  const result = await staffService.inviteStaff(req.body, req.user);
  const { staff } = result;

  let message;
  if (!result.created) message = `Existing user "${staff.name}" was granted staff access.`;
  else if (result.emailSent) message = `Invitation emailed to ${staff.email}.`;
  else message = `Account created for ${staff.email}. Share the setup link with them.`;

  res.status(result.created ? 201 : 200).json({ success: true, message, data: result });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const staff = await staffService.updateStaffProfile(req.params.id, req.body, req.user);
  res.json({ success: true, message: 'Profile updated', data: staff });
});

export const changeRole = asyncHandler(async (req, res) => {
  const staff = await staffService.changeStaffRole(req.params.id, req.body, req.user);
  res.json({ success: true, message: 'Role updated', data: staff });
});

export const setSuperAdmin = asyncHandler(async (req, res) => {
  const staff = await staffService.setSuperAdmin(req.params.id, req.body, req.user);
  res.json({ success: true, message: 'Super admin status updated', data: staff });
});

export const revoke = asyncHandler(async (req, res) => {
  const { name } = await staffService.revokeStaffAccess(req.params.id, req.user);
  res.json({ success: true, message: `${name} is no longer staff and reverts to a regular customer.` });
});

export const passwordLink = asyncHandler(async (req, res) => {
  const result = await staffService.createPasswordLink(req.params.id, req.user);
  res.json({ success: true, data: result });
});

export const remove = asyncHandler(async (req, res) => {
  const { name } = await staffService.deleteStaffAccount(req.params.id, req.user);
  res.json({ success: true, message: `${name}'s account was permanently deleted.` });
});