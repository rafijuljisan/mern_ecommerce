import { Address } from '../../models/Address.js';
import { ApiToken } from '../../models/ApiToken.js';
import { ChatParticipant } from '../../models/ChatParticipant.js';
import { DeviceToken } from '../../models/DeviceToken.js';
import { Notification } from '../../models/Notification.js';
import { Order } from '../../models/Order.js';
import { PasswordToken } from '../../models/PasswordToken.js';
import { Role } from '../../models/Role.js';
import { User } from '../../models/User.js';
import { Wishlist } from '../../models/Wishlist.js';
import { logActivity } from '../../services/activityLog.js';
import { deleteImage } from '../../services/imageService.js';
import { isMailEnabled } from '../../services/mailer.js';
import { emailPasswordLink, issuePasswordLink } from '../../services/passwordLinks.js';
import { ApiError } from '../../utils/ApiError.js';
import { escapeRegex } from '../../utils/escapeRegex.js';
import { buildMeta } from '../../utils/pagination.js';

/** Staff = a super admin, or anyone with a role or direct permissions (they can all enter the panel). */
const STAFF_FILTER = { $or: [{ isAdmin: true }, { role: { $ne: null } }, { 'permissions.0': { $exists: true } }] };

const fieldError = (field, message) => new ApiError(422, message, [{ field, message }]);

function present(user) {
  const role = user.role && typeof user.role === 'object' && user.role.name ? user.role : null;
  const locked = user.lockedUntil && new Date(user.lockedUntil) > new Date();

  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    phone: user.phone ?? null,
    avatar: user.avatar ?? null,
    isAdmin: Boolean(user.isAdmin),
    role: role ? { id: String(role._id), name: role.name, slug: role.slug } : null,
    directPermissions: user.permissions?.length ?? 0,
    twoFactorEnabled: Boolean(user.twoFactor?.confirmedAt),
    lockedUntil: locked ? user.lockedUntil : null,
    createdAt: user.createdAt,
  };
}

async function loadStaff(id) {
  const user = await User.findById(id).populate('role', 'name slug').lean();
  return user ? present(user) : null;
}

async function findUserOrFail(id) {
  const user = await User.findById(id);
  if (!user) throw ApiError.notFound('User not found');
  return user;
}

const isSelf = (actor, user) => actor._id.equals(user._id);

function assertNotSelf(actor, user, message) {
  if (isSelf(actor, user)) throw new ApiError(422, message);
}

/** Laravel's denyIfOtherSuperAdmin(): other super admins cannot be modified here. */
function assertEditable(actor, user) {
  if (user.isAdmin && !isSelf(actor, user)) {
    throw ApiError.forbidden('Super admin accounts cannot be modified here.');
  }
}

async function resolveRole(roleId) {
  if (!roleId) return null;
  const role = await Role.findById(roleId).select('name slug').lean();
  if (!role) throw fieldError('roleId', 'Select a valid role');
  return role;
}

async function roleNameOf(roleId) {
  if (!roleId) return null;
  const role = await Role.findById(roleId).select('name').lean();
  return role?.name ?? null;
}

async function saveUser(user) {
  try {
    await user.save();
  } catch (err) {
    if (err?.code === 11000) throw fieldError('email', 'This email is already used by another account');
    throw err;
  }
}

const audit = (event, user, description, properties = {}) =>
  logActivity({
    logName: 'staff',
    event,
    description,
    subject: { type: 'User', id: user._id, label: user.email },
    properties,
  });

export async function listStaff({ page, limit, search }) {
  const filter = search
    ? {
        $and: [
          STAFF_FILTER,
          { $or: ['name', 'email', 'phone'].map((field) => ({ [field]: new RegExp(escapeRegex(search), 'i') })) },
        ],
      }
    : STAFF_FILTER;

  const [rows, total] = await Promise.all([
    User.find(filter)
      .populate('role', 'name slug')
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  return { items: rows.map(present), meta: buildMeta(page, limit, total) };
}

/**
 * Invites a new staff member, or promotes an existing account (e.g. a customer) with the same email.
 * New accounts get a one-time setup link, emailed when SMTP is configured.
 */
export async function inviteStaff({ name, email, roleId, isAdmin, avatar }, actor) {
  const role = await resolveRole(roleId);
  if (!role && !isAdmin) throw fieldError('roleId', 'Select a role or grant super admin access');

  const existing = await User.findOne({ email });

  if (existing) {
    assertEditable(actor, existing);
    const oldAvatar = existing.avatar;

    existing.role = role?._id ?? null; // Laravel syncRoles() replaces the previous roles
    if (isAdmin) existing.isAdmin = true;
    if (avatar) existing.avatar = avatar;
    await saveUser(existing);

    if (avatar && oldAvatar && oldAvatar !== avatar) await deleteImage(oldAvatar);
    await audit('granted_access', existing, 'Granted staff access to an existing account', {
      attributes: { role: role?.name ?? null, isAdmin: existing.isAdmin },
    });

    return { staff: await loadStaff(existing._id), created: false, link: null, emailSent: false };
  }

  const user = new User({ name, email, isAdmin, role: role?._id ?? null, avatar: avatar ?? undefined });
  await saveUser(user);

  const link = await issuePasswordLink(user, 'invite', actor._id);
  const emailSent = await emailPasswordLink(user, link);

  await audit('invited', user, 'Invited a new staff member', {
    attributes: { role: role?.name ?? null, isAdmin, emailSent },
  });

  return { staff: await loadStaff(user._id), created: true, link, emailSent };
}

export async function updateStaffProfile(id, { name, email, avatar }, actor) {
  const user = await findUserOrFail(id);
  assertEditable(actor, user);

  if (email !== user.email && (await User.exists({ email, _id: { $ne: user._id } }))) {
    throw fieldError('email', 'This email is already used by another account');
  }

  const before = { name: user.name, email: user.email, avatar: user.avatar ?? null };

  user.name = name;
  user.email = email;
  if (avatar !== undefined) user.avatar = avatar ?? undefined;
  await saveUser(user);

  const after = { name: user.name, email: user.email, avatar: user.avatar ?? null };

  if (before.avatar && before.avatar !== after.avatar) await deleteImage(before.avatar);

  const changed = Object.keys(after).filter((key) => before[key] !== after[key]);
  if (changed.length) {
    await audit('profile_updated', user, 'Updated a staff profile', {
      old: Object.fromEntries(changed.map((key) => [key, before[key]])),
      attributes: Object.fromEntries(changed.map((key) => [key, after[key]])),
    });
  }

  return loadStaff(user._id);
}

export async function changeStaffRole(id, { roleId }, actor) {
  const user = await findUserOrFail(id);
  assertEditable(actor, user);

  const role = await resolveRole(roleId);
  const previous = await roleNameOf(user.role);

  user.role = role?._id ?? null;
  await saveUser(user);

  if (previous !== (role?.name ?? null)) {
    await audit('role_changed', user, 'Changed a staff role', {
      old: { role: previous },
      attributes: { role: role?.name ?? null },
    });
  }

  return loadStaff(user._id);
}

/** Laravel toggleSuperAdmin(): any super admin may change another's status, never their own. */
export async function setSuperAdmin(id, { isAdmin }, actor) {
  const user = await findUserOrFail(id);
  assertNotSelf(actor, user, 'You cannot change your own super admin status');

  if (user.isAdmin !== isAdmin) {
    user.isAdmin = isAdmin;
    await saveUser(user);
    await audit(
      isAdmin ? 'super_admin_granted' : 'super_admin_revoked',
      user,
      isAdmin ? 'Granted super admin access' : 'Revoked super admin access'
    );
  }

  return loadStaff(user._id);
}

/** Removes every role, direct permission and the super admin flag: the account becomes a customer. */
export async function revokeStaffAccess(id, actor) {
  const user = await findUserOrFail(id);
  assertNotSelf(actor, user, 'You cannot revoke your own access');
  assertEditable(actor, user);

  const previous = { role: await roleNameOf(user.role), directPermissions: user.permissions.length };

  user.role = null;
  user.permissions = [];
  user.isAdmin = false;
  await saveUser(user);

  await audit('access_revoked', user, 'Removed all staff access', { old: previous });
  return { name: user.name };
}

/**
 * New one-time password link. A link for ANOTHER super admin is only ever emailed, never returned,
 * so one super admin cannot take over another's account.
 */
export async function createPasswordLink(id, actor) {
  const user = await User.findById(id).select('+password');
  if (!user) throw ApiError.notFound('User not found');

  const otherSuperAdmin = user.isAdmin && !isSelf(actor, user);

  if (otherSuperAdmin && !isMailEnabled()) {
    throw new ApiError(
      422,
      'Email is not set up, so a password link for another super admin cannot be delivered safely.'
    );
  }

  const link = await issuePasswordLink(user, user.password ? 'reset' : 'invite', actor._id);
  const emailSent = await emailPasswordLink(user, link);

  if (otherSuperAdmin && !emailSent) {
    await PasswordToken.deleteMany({ user: user._id, usedAt: null });
    throw new ApiError(502, 'The email could not be sent. Please try again later.');
  }

  await audit('password_link_created', user, 'Created a one-time password link', {
    attributes: { purpose: link.purpose, emailSent },
  });

  return { name: user.name, email: user.email, link: otherSuperAdmin ? null : link, emailSent };
}

/** Permanent delete. Accounts with orders are refused (use revoke instead). */
export async function deleteStaffAccount(id, actor) {
  const user = await findUserOrFail(id);
  assertNotSelf(actor, user, 'You cannot delete your own account');
  assertEditable(actor, user);

  if (await Order.exists({ user: user._id })) {
    throw ApiError.conflict(`${user.name} has orders and cannot be deleted. Use "Remove access" instead.`);
  }

  const snapshot = { name: user.name, email: user.email, avatar: user.avatar ?? null };
  await user.deleteOne();

  // Personal data goes with the account. History (order notes, status history, chat messages,
  // activity log) keeps its entries: those references are nullable and store the name.
  const owned = { user: user._id };
  const results = await Promise.allSettled([
    ApiToken.deleteMany(owned),
    DeviceToken.deleteMany(owned),
    Address.deleteMany(owned),
    Wishlist.deleteMany(owned),
    ChatParticipant.deleteMany(owned),
    PasswordToken.deleteMany(owned),
    Notification.deleteMany({ notifiable: user._id }),
  ]);

  for (const result of results) {
    if (result.status === 'rejected') console.warn('Staff account cleanup step failed:', result.reason?.message);
  }

  await deleteImage(snapshot.avatar);
  await audit('account_deleted', user, 'Permanently deleted a staff account', {
    old: { name: snapshot.name, email: snapshot.email },
  });

  return { name: snapshot.name };
}