import { asyncHandler } from '../../utils/asyncHandler.js';
import { REFRESH_COOKIE, clearRefreshCookie, setRefreshCookie } from '../../utils/tokens.js';
import * as authService from './auth.service.js';

export const register = asyncHandler(async (req, res) => {
  const { user, accessToken, refreshToken } = await authService.register(req.body);
  setRefreshCookie(res, refreshToken);
  res.status(201).json({ success: true, data: { user, accessToken } });
});

export const login = asyncHandler(async (req, res) => {
  const { user, accessToken, refreshToken } = await authService.login(req.body);
  setRefreshCookie(res, refreshToken);
  res.json({ success: true, data: { user, accessToken } });
});

export const refresh = asyncHandler(async (req, res) => {
  const { user, accessToken, refreshToken } = await authService.refresh(req.cookies?.[REFRESH_COOKIE]);
  setRefreshCookie(res, refreshToken);
  res.json({ success: true, data: { user, accessToken } });
});

export const logout = asyncHandler(async (_req, res) => {
  clearRefreshCookie(res);
  res.json({ success: true, message: 'Logged out' });
});

export const logoutAll = asyncHandler(async (req, res) => {
  await authService.revokeAllSessions(req.user.id);
  clearRefreshCookie(res);
  res.json({ success: true, message: 'Logged out from all devices' });
});

export const me = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { user: authService.toPublicUser(req.user) } });
});
