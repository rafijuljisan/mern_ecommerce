import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyAccessToken } from '../utils/tokens.js';
import { ALL_PERMISSIONS } from '../config/permissions.js';

function extractBearer(req) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  return scheme === 'Bearer' && token ? token : null;
}

export async function resolveUser(token) {
  const payload = verifyAccessToken(token);
  const user = await User.findById(payload.sub).populate('role', 'name slug permissions');

  if (!user || user.tokenVersion !== payload.v) {
    throw ApiError.unauthorized('Session is no longer valid');
  }
  return user;
}

/** Requires a valid access token. Sets req.user. */
export const authenticate = asyncHandler(async (req, _res, next) => {
  const token = extractBearer(req);
  if (!token) throw ApiError.unauthorized();

  req.user = await resolveUser(token);
  next();
});

/** Sets req.user when a valid token is sent, otherwise continues as guest. (Guest checkout.) */
export const optionalAuth = asyncHandler(async (req, _res, next) => {
  const token = extractBearer(req);
  if (!token) return next();

  try {
    req.user = await resolveUser(token);
  } catch {
    // Invalid token on an optional route is treated as a guest.
  }
  next();
});

/** Laravel's `is_admin` middleware: a super admin, or anyone holding at least one permission. */
export const requireAdmin = (req, _res, next) => {
  if (!req.user) return next(ApiError.unauthorized());
  if (!req.user.hasAdminAccess()) return next(ApiError.forbidden('You do not have admin access.'));
  next();
};

/** Laravel's FinanceAccess middleware: a super admin, or anyone holding a finance_* permission. */
export const requireFinanceAccess = (req, _res, next) => {
  if (!req.user) return next(ApiError.unauthorized());
  if (!req.user.hasFinanceAccess()) return next(ApiError.forbidden('You do not have access to Finance.'));
  next();
};

/** Super admins only (Laravel's authorizeSuperAdmin() on the Staff screen). */
export const requireSuperAdmin = (req, _res, next) => {
  if (!req.user) return next(ApiError.unauthorized());
  if (!req.user.isSuperAdmin()) return next(ApiError.forbidden('Only super admins can do this.'));
  next();
};
requireSuperAdmin.isSuperAdminGuard = true;

/** Equivalent of Laravel's `can:xxx` middleware. Passes if the user has ANY of the permissions. */
const KNOWN_PERMISSIONS = new Set(ALL_PERMISSIONS);

export const requirePermission = (...permissions) => {
  // A typo here would silently lock everyone but super admins out of the route.
  const unknown = permissions.filter((p) => !KNOWN_PERMISSIONS.has(p));
  if (unknown.length) console.warn(`requirePermission: unknown permission key(s): ${unknown.join(', ')}`);

  const guard = (req, _res, next) => {
    if (!req.user) return next(ApiError.unauthorized());
    if (!permissions.some((p) => req.user.can(p))) return next(ApiError.forbidden());
    next();
  };

  // Read by `npm run permissions:audit`.
  guard.isPermissionGuard = true;
  guard.permissions = permissions;
  return guard;
};
