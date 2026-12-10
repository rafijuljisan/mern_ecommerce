import { PERMISSION_GROUPS, SYSTEM_ROLE_SLUGS } from '../../config/permissions.js';
import { Role } from '../../models/Role.js';
import { User } from '../../models/User.js';
import { ApiError } from '../../utils/ApiError.js';

const slugify = (text) =>
  String(text)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const fieldError = (field, message) => new ApiError(422, message, [{ field, message }]);

/** Laravel Role::isSystem(): built-in roles cannot be renamed or deleted. */
export const isSystemRole = (role) => SYSTEM_ROLE_SLUGS.includes(role.slug);

function present(role, userCount = 0) {
  return {
    id: String(role._id),
    name: role.name,
    slug: role.slug,
    description: role.description ?? '',
    permissions: [...(role.permissions ?? [])],
    isSystem: isSystemRole(role),
    userCount,
    createdAt: role.createdAt,
    updatedAt: role.updatedAt,
  };
}

/** Every permission grouped by module, for the matrix editor. */
export function permissionCatalog() {
  return Object.entries(PERMISSION_GROUPS).map(([module, names]) => ({
    module,
    finance: module.startsWith('finance_'),
    permissions: names.map((permission) => ({ name: permission, action: permission.slice(module.length + 1) })),
  }));
}

async function findRoleOrFail(id) {
  const role = await Role.findById(id);
  if (!role) throw ApiError.notFound('Role not found');
  return role;
}

async function assertNameAvailable(name, exceptId = null) {
  const slug = slugify(name);
  if (!slug) throw fieldError('name', 'Use letters or numbers in the role name');

  const taken = await Role.exists({ slug, ...(exceptId ? { _id: { $ne: exceptId } } : {}) });
  if (taken) throw fieldError('name', 'A role with this name already exists');

  return slug;
}

async function saveRole(role) {
  try {
    await role.save();
  } catch (err) {
    if (err?.code === 11000) throw fieldError('name', 'A role with this name already exists');
    throw err;
  }
}

export async function listRoles() {
  const [roles, counts] = await Promise.all([
    Role.find().sort({ createdAt: 1, _id: 1 }).lean(),
    User.aggregate([{ $match: { role: { $ne: null } } }, { $group: { _id: '$role', count: { $sum: 1 } } }]),
  ]);

  const byRole = new Map(counts.map((row) => [String(row._id), row.count]));
  return roles.map((role) => present(role, byRole.get(String(role._id)) ?? 0));
}

export async function getRole(id) {
  const role = await findRoleOrFail(id);

  const [users, userCount] = await Promise.all([
    User.find({ role: role._id }).select('name email avatar isAdmin').sort({ name: 1 }).limit(500).lean(),
    User.countDocuments({ role: role._id }),
  ]);

  return {
    ...present(role, userCount),
    users: users.map((user) => ({
      id: String(user._id),
      name: user.name,
      email: user.email,
      avatar: user.avatar ?? null,
      isAdmin: Boolean(user.isAdmin),
    })),
  };
}

export async function createRole({ name, description, permissions }) {
  const slug = await assertNameAvailable(name);
  const role = new Role({ name, slug, description: description || undefined, permissions });

  await saveRole(role);
  return present(role, 0);
}

export async function updateRole(id, { name, description, permissions }) {
  const role = await findRoleOrFail(id);

  if (name !== undefined && name !== role.name) {
    if (isSystemRole(role)) throw fieldError('name', 'System role names cannot be changed');
    role.slug = await assertNameAvailable(name, role._id);
    role.name = name;
  }

  if (description !== undefined) role.description = description || undefined;
  if (permissions !== undefined) role.permissions = permissions;

  await saveRole(role);
  return present(role, await User.countDocuments({ role: role._id }));
}

export async function deleteRole(id) {
  const role = await findRoleOrFail(id);
  if (isSystemRole(role)) throw new ApiError(422, 'System roles cannot be deleted');

  await role.deleteOne();

  // Spatie detaches a deleted role from its users; here the reference is cleared.
  const { modifiedCount } = await User.updateMany({ role: role._id }, { $set: { role: null } });

  return { name: role.name, detachedUsers: modifiedCount };
}