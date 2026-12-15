// Admin panel address. The server sends it with the user; VITE_ADMIN_URL is the fallback.
const ADMIN_URL = (import.meta.env.VITE_ADMIN_URL || '').replace(/\/+$/, '');

/** Development only: the admin panel runs on port 5173, next to the storefront on the same host. */
const devAdminUrl = () => (import.meta.env.DEV ? `${window.location.protocol}//${window.location.hostname}:5173` : '');

/**
 * Is this person staff (any role except customer)?
 * Uses the server's `portal` answer. A user loaded before that field existed falls back to the older fields.
 */
export function isStaffUser(user) {
  if (!user) return false;
  if (user.portal) return user.portal === 'admin';
  return Boolean(user.canAccessAdmin || user.isSuperAdmin || user.role);
}

/** The admin panel address for a staff member, or null for a customer (or when no address is known). */
export function adminPortalUrl(user) {
  if (!isStaffUser(user)) return null;
  return user.portalUrl || ADMIN_URL || devAdminUrl() || null;
}