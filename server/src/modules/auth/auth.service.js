import { User } from '../../models/User.js';
import { env } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';
import { imageUrls } from '../../services/imageService.js';
import { ALL_PERMISSIONS } from '../../config/permissions.js';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../../utils/tokens.js';

const INVALID_CREDENTIALS = 'These credentials do not match our records';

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
    role: user.role && typeof user.role === 'object' ? { name: user.role.name, slug: user.role.slug } : null,
    isSuperAdmin: user.isSuperAdmin(),
    canAccessAdmin: user.hasAdminAccess(),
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
  const exists = await User.exists({ email });
  if (exists) throw ApiError.conflict('An account with this email already exists');

  const created = await User.create({ name, email, phone, password });
  const user = await loadWithRole(created.id);

  return { user: toPublicUser(user), ...issueTokens(user) };
}

export async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+password').populate('role', 'name slug permissions');

  if (!user) throw ApiError.unauthorized(INVALID_CREDENTIALS);

  if (user.isLocked()) {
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
    throw ApiError.unauthorized(INVALID_CREDENTIALS);
  }

  if (user.failedLoginAttempts > 0 || user.lockedUntil) {
    await User.updateOne({ _id: user._id }, { $set: { failedLoginAttempts: 0, lockedUntil: null } });
  }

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
