import { asyncHandler } from '../../utils/asyncHandler.js';
import { REFRESH_COOKIE, clearRefreshCookie, setRefreshCookie } from '../../utils/tokens.js';
import * as authService from './auth.service.js';
import { completePasswordLink, inspectPasswordLink } from '../../services/passwordLinks.js';
import { requestInfo } from '../../services/loginAttempts.js';

export const register = asyncHandler(async (req, res) => {
  const { user, accessToken, refreshToken } = await authService.register(req.body);
  setRefreshCookie(res, refreshToken);
  res.status(201).json({ success: true, data: { user, accessToken } });
});

export const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body, requestInfo(req));

  // 2FA account: no session yet, the client must send the code to /auth/two-factor-challenge.
  if (result.twoFactorRequired) {
    return res.json({ success: true, data: { twoFactorRequired: true, challengeToken: result.challengeToken } });
  }

  setRefreshCookie(res, result.refreshToken);
  res.json({ success: true, data: { user: result.user, accessToken: result.accessToken } });
});

export const twoFactorChallenge = asyncHandler(async (req, res) => {
  const { user, accessToken, refreshToken } = await authService.completeTwoFactorLogin(req.body, requestInfo(req));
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

/** Public: who a one-time password link belongs to (shown on the Set password page). */
export const passwordSetupInfo = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await inspectPasswordLink(req.params.token) });
});

/** Public: sets the password from a one-time link. Every existing session is signed out. */
export const passwordSetup = asyncHandler(async (req, res) => {
  const { email } = await completePasswordLink(req.body.token, req.body.password);
  clearRefreshCookie(res);
  res.json({ success: true, message: 'Your password has been saved. You can sign in now.', data: { email } });
});
