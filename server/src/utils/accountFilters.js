/** Staff = can enter the admin panel: a super admin, or anyone with a role or direct permissions. */
export const STAFF_FILTER = {
  $or: [{ isAdmin: true }, { role: { $ne: null } }, { 'permissions.0': { $exists: true } }],
};

/** Customers = everyone else (Laravel: is_admin = false and no roles). */
export const CUSTOMER_FILTER = { isAdmin: { $ne: true }, role: null, 'permissions.0': { $exists: false } };

export const isStaffAccount = (user) => Boolean(user.isAdmin || user.role || user.permissions?.length);