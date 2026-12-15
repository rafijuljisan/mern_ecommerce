import { User } from '../../models/User.js';
import { env } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';
import { imageUrls } from '../../services/imageService.js';
import { ALL_PERMISSIONS } from '../../config/permissions.js';
import { signAccessToken, signChallengeToken, signRefreshToken, verifyChallengeToken, verifyRefreshToken } from '../../utils/tokens.js';
import { availableIn, clear, hit, tooManyAttempts } from '../../utils/rateLimiter.js';
import { recordLoginAttempt } from '../../services/loginAttempts.js';
import { isEnabled as twoFactorEnabled, verifyChallenge } from '../twoFactor/twoFactor.service.js';
import { canClaimGuestAccount, claimGuestAccount, linkGuestOrders } from '../../services/guestAccounts.js';
import { normalizeBdPhone } from '../../utils/bdPhone.js';

const INVALID_CREDENTIALS = 'These credentials do not match our records';

/** Laravel LoginRequest: 5 tries per email + IP address per minute. */
const THROTTLE_MAX = 5;

export function toPublicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone ?? null,
    avatar: user.avatar ?? null,
    avatarUrls: imageUrls(user.avatar),
    isAdmin: user.isAdmin,
    emailVerified: Boolean(user.emailVerifiedAt),
    twoFactorEnabled: Boolean(user.twoFactor?.confirmedAt),
    deletionRequestedAt: user.deletionRequestedAt ?? null,
    role: user.role && typeof user.role === 'object' ? { name: user.role.name, slug: user.role.slug } : null,
    isSuperAdmin: user.isSuperAdmin(),
    canAccessAdmin: user.hasAdminAccess(),
    // Which app this person belongs to, decided here once so the admin panel and the storefront always agree.
    portal: user.isStaff() ? 'admin' : 'customer',
    // Customers land through the storefront's /auth/callback page, which picks the session up from the cookie.
    portalUrl: user.isStaff()
      ? env.adminUrl
      : `${env.storefrontUrl}/auth/callback?${new URLSearchParams({ status: 'ok', next: '/account' })}`,
    canAccessFinance: user.hasFinanceAccess(),
    // Super admins bypass every permission check, so the UI gets the full list.
    permissions: user.isAdmin ? ALL_PERMISSIONS : user.getAllPermissions(),
  };
}

function issueTokens(user) {
  return {
    accessToken: signAccessToken(user),
    refreshToken: signRefreshToken(user),
  };
}

async function loadWithRole(id) {
  return User.findById(id).populate('role', 'name slug permissions');
}

export async function register({ name, email, phone, password }) {
  const existing = await User.findOne({ email });

  if (existing) {
    // A guest checkout already created this account: registering with its email claims it.
    if (!canClaimGuestAccount(existing)) throw ApiError.conflict('An account with this email already exists');

    await claimGuestAccount(existing, { name, phone, password });
    await linkGuestOrders(existing);

    const claimed = await loadWithRole(existing.id);
    return { user: toPublicUser(claimed), ...issueTokens(claimed) };
  }

  const created = await User.create({ name, email, phone: phone ? (normalizeBdPhone(phone) ?? undefined) : undefined, password });
  await linkGuestOrders(created); // old orders placed with this email and no account (Laravel: RegisteredUserController)

  const user = await loadWithRole(created.id);
  return { user: toPublicUser(user), ...issueTokens(user) };
}

export async function login({ email, password }, context = {}) {
  const throttleKey = `login:${email}|${context.ip ?? ''}`;
  if (tooManyAttempts(throttleKey, THROTTLE_MAX)) {
    throw new ApiError(429, `Too many login attempts. Please try again in ${availableIn(throttleKey)} second(s).`);
  }

  const user = await User.findOne({ email }).select('+password').populate('role', 'name slug permissions');

  if (!user) {
    hit(throttleKey, 60);
    await recordLoginAttempt({ email, status: 'failed', reason: 'invalid_credentials', context });
    throw ApiError.unauthorized(INVALID_CREDENTIALS);
  }

  if (user.isLocked()) {
    await recordLoginAttempt({ user, email, status: 'locked', reason: 'account_locked', context });
    const minutes = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
    throw new ApiError(423, `Account is temporarily locked. Try again in ${minutes} minute(s).`);
  }

  const ok = await user.comparePassword(password);

  if (!ok) {
    const attempts = user.failedLoginAttempts + 1;

    if (attempts >= env.MAX_LOGIN_ATTEMPTS) {
      await User.updateOne(
        { _id: user._id },
        { $set: { failedLoginAttempts: 0, lockedUntil: new Date(Date.now() + env.LOCK_MINUTES * 60000) } }
      );
    } else {
      await User.updateOne({ _id: user._id }, { $inc: { failedLoginAttempts: 1 } });
    }
    hit(throttleKey, 60);
    await recordLoginAttempt({ user, email, status: 'failed', reason: 'invalid_credentials', context });
    throw ApiError.unauthorized(INVALID_CREDENTIALS);
  }

  clear(throttleKey);

  if (user.failedLoginAttempts > 0 || user.lockedUntil) {
    await User.updateOne({ _id: user._id }, { $set: { failedLoginAttempts: 0, lockedUntil: null } });
  }

  // Password is right but the account has 2FA: no session yet, only a 5-minute challenge.
  if (twoFactorEnabled(user)) {
    await recordLoginAttempt({ user, email, status: 'success', reason: 'two_factor_required', context });
    return { twoFactorRequired: true, challengeToken: signChallengeToken(user) };
  }

  await recordLoginAttempt({ user, email, status: 'success', context });

  return { user: toPublicUser(user), ...issueTokens(user) };
}

/** Second login step: checks the authenticator (or recovery) code and issues the session. */
export async function completeTwoFactorLogin({ challengeToken, code, recoveryCode }, context = {}) {
  let payload;
  try {
    payload = verifyChallengeToken(challengeToken);
  } catch {
    throw ApiError.unauthorized('Your sign-in session expired. Please sign in again.');
  }

  const throttleKey = `two-factor:${payload.sub}|${context.ip ?? ''}`;
  if (tooManyAttempts(throttleKey, THROTTLE_MAX)) {
    throw new ApiError(429, `Too many attempts. Please try again in ${availableIn(throttleKey)} second(s).`);
  }

  const user = await User.findById(payload.sub)
    .select('+twoFactor.secret +twoFactor.recoveryCodes')
    .populate('role', 'name slug permissions');

  if (!user || user.tokenVersion !== payload.v || !twoFactorEnabled(user)) {
    throw ApiError.unauthorized('Your sign-in session expired. Please sign in again.');
  }

  if (user.isLocked()) {
    await recordLoginAttempt({ user, email: user.email, status: 'locked', reason: 'account_locked', context });
    throw new ApiError(423, 'Account is temporarily locked. Please try again later.');
  }

  const result = await verifyChallenge(user, { code, recoveryCode });

  if (!result.ok) {
    hit(throttleKey, 60);
    await recordLoginAttempt({
      user,
      email: user.email,
      status: 'failed',
      reason: result.kind === 'recovery' ? 'two_factor_invalid_recovery_code' : 'two_factor_invalid_code',
      context,
    });

    const field = result.kind === 'recovery' ? 'recoveryCode' : 'code';
    const message = result.kind === 'recovery' ? 'The provided recovery code is invalid.' : 'The provided two-factor code is invalid.';
    throw new ApiError(422, message, [{ field, message }]);
  }

  clear(throttleKey);
  await recordLoginAttempt({ user, email: user.email, status: 'success', reason: 'two_factor_verified', context });

  return { user: toPublicUser(user), ...issueTokens(user) };
}

export async function refresh(refreshToken) {
  if (!refreshToken) throw ApiError.unauthorized('Missing refresh token');

  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw ApiError.unauthorized('Invalid or expired refresh token');
  }

  const user = await loadWithRole(payload.sub);
  if (!user || user.tokenVersion !== payload.v) {
    throw ApiError.unauthorized('Session is no longer valid');
  }

  return { user: toPublicUser(user), ...issueTokens(user) };
}

/** Revokes every active session of the user (all devices). */
export async function revokeAllSessions(userId) {
  await User.updateOne({ _id: userId }, { $inc: { tokenVersion: 1 } });
}
