import rateLimit from 'express-rate-limit';
import { User } from '../../models/User.js';
import { ensureNumericId } from '../../models/plugins/numericId.js';
import { ApiError } from '../../utils/ApiError.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { findByToken, issueToken, revokeToken } from '../../services/apiTokens.js';
import { fieldError } from './errors.js';
import { recordLoginAttempt, requestInfo } from '../../services/loginAttempts.js';
import { verifyChallenge } from '../twoFactor/twoFactor.service.js';

const bearer = (req) => {
  const [scheme, token] = String(req.headers.authorization ?? '').split(' ');
  return scheme === 'Bearer' && token ? token : null;
};

/** auth:sanctum equivalent. Sets req.user and req.apiToken. */
export const v1Authenticate = asyncHandler(async (req, _res, next) => {
  const raw = bearer(req);
  const found = raw ? await findByToken(raw) : null;
  if (!found) throw ApiError.unauthorized();

  req.user = found.user;
  req.apiToken = found.token;
  next();
});

export const loginLimiter = rateLimit({
  windowMs: 60_000,
  limit: 10,
  standardHeaders: false,
  legacyHeaders: false,
  message: { message: 'Too Many Attempts.' },
});

async function userPayload(user) {
  return {
    id: await ensureNumericId(user),
    name: user.name,
    email: user.email,
    is_admin: Boolean(user.isAdmin),
    // Only what is assigned through roles / direct permissions, exactly like Spatie's getAllPermissions().
    permissions: user.getAllPermissions(),
  };
}

/** Mobile logins are recorded in the same login-attempts table, tagged channel "mobile". */
const recordMobile = (req, fields) => recordLoginAttempt({ ...fields, channel: 'mobile', context: requestInfo(req) });

async function respondWithToken(req, res, user, { deviceName, reason = null } = {}) {
  if (!user.hasAdminAccess()) {
    await recordMobile(req, { user, email: user.email, status: 'failed', reason: 'no_admin_access' });
    throw fieldError('email', 'This account does not have admin panel access.');
  }

  const token = await issueToken(user, deviceName ?? 'mobile-app');
  await recordMobile(req, { user, email: user.email, status: 'success', reason });
  res.json({ token, user: await userPayload(user) });
}

export const login = asyncHandler(async (req, res) => {
  const { email, password, device_name: deviceName } = req.body;
  const normalized = email.toLowerCase();

  const user = await User.findOne({ email: normalized }).select('+password').populate('role', 'name slug permissions');
  if (!user || !(await user.comparePassword(password))) {
    await recordMobile(req, { user, email: normalized, status: 'failed', reason: 'invalid_credentials' });
    throw fieldError('email', 'The provided credentials are incorrect.');
  }

  // Accounts with 2FA must also send a code, so the mobile login cannot bypass it.
  if (user.twoFactor?.confirmedAt) {
    const secured = await User.findById(user._id).select('+twoFactor.secret +twoFactor.recoveryCodes');
    const code = req.body.code ?? req.body.two_factor_code;
    const recoveryCode = req.body.recovery_code;

    if (!code && !recoveryCode) throw fieldError('code', 'Two-factor authentication code required.');

    const result = await verifyChallenge(secured, { code, recoveryCode });
    if (!result.ok) {
      await recordMobile(req, {
        user,
        email: normalized,
        status: 'failed',
        reason: result.kind === 'recovery' ? 'two_factor_invalid_recovery_code' : 'two_factor_invalid_code',
      });
      throw fieldError('code', 'The provided two-factor code is invalid.');
    }
  }

  await respondWithToken(req, res, user, { deviceName });
});

/** Verifies a Google access token with Google and returns the account's email, or null. */
async function googleEmail(accessToken) {
  try {
    const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: `Bearer ${accessToken}` } });
    if (!response.ok) return null;
    const profile = await response.json();
    return profile.email && profile.email_verified !== false ? String(profile.email).toLowerCase() : null;
  } catch {
    return null;
  }
}

export const googleLogin = asyncHandler(async (req, res) => {
  const email = await googleEmail(req.body.provider_token);
  if (!email) throw fieldError('email', 'Invalid or expired Google token.');

  const user = await User.findOne({ email }).populate('role', 'name slug permissions');
  if (!user) {
    await recordMobile(req, { email, status: 'failed', reason: 'no_account' });
    throw fieldError('email', 'No account found for this Google email address.');
  }

  await respondWithToken(req, res, user, { deviceName: req.body.device_name, reason: 'google_login' });
});

export const logout = asyncHandler(async (req, res) => {
  await revokeToken(req.apiToken);
  res.json({ message: 'Logged out.' });
});

export const me = asyncHandler(async (req, res) => {
  res.json({ user: await userPayload(req.user) });
});
