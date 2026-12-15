import mongoose from 'mongoose';
import { numericIdPlugin } from './plugins/numericId.js';
import bcrypt from 'bcryptjs';
import './Role.js'; // registers the Role model so populate('role') always works

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 255 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true, maxlength: 20, index: true },
    address: { type: String, trim: true },
    avatar: { type: String },

    password: { type: String, select: false }, // null for social-only accounts
    provider: { type: String }, // google | facebook
    providerId: { type: String },

    isAdmin: { type: Boolean, default: false }, // can enter the admin panel (Laravel: is_admin)
    role: { type: mongoose.Schema.Types.ObjectId, ref: 'Role', default: null },
    permissions: { type: [String], default: [] }, // direct permissions (Spatie model_has_permissions)

    emailVerifiedAt: { type: Date },

    twoFactor: {
      secret: { type: String, select: false },
      recoveryCodes: { type: [String], select: false },
      confirmedAt: { type: Date },
    },

    failedLoginAttempts: { type: Number, default: 0 },
    lockedUntil: { type: Date, default: null },
    tokenVersion: { type: Number, default: 0 }, // bump to revoke all sessions
    deletionRequestedAt: { type: Date },

    // Created by guest checkout and never claimed. Cleared the moment any password is set (see the pre-save hook).
    isGuest: { type: Boolean, default: false },

    legacyId: { type: Number, index: true, sparse: true }, // users.id from the Laravel DB
  },
  { timestamps: true }
);

userSchema.index({ provider: 1, providerId: 1 }, { sparse: true });

userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password') || !this.password) return;
  this.password = await bcrypt.hash(this.password, 12);
  // A password set on an existing account (claim, reset, invite, change) means a person owns it now.
  if (!this.isNew) this.isGuest = false;
});

userSchema.methods.comparePassword = function comparePassword(plain) {
  if (!this.password) return Promise.resolve(false);
  return bcrypt.compare(plain, this.password);
};

userSchema.methods.isLocked = function isLocked() {
  return Boolean(this.lockedUntil && this.lockedUntil > new Date());
};

/** Union of role permissions and direct permissions. Requires `role` to be populated. */
userSchema.methods.getAllPermissions = function getAllPermissions() {
  const fromRole = this.role && typeof this.role === 'object' ? this.role.permissions || [] : [];
  return [...new Set([...fromRole, ...this.permissions])];
};

/** Super admin = the is_admin flag (Laravel's Gate::before bypasses every permission check). */
userSchema.methods.isSuperAdmin = function isSuperAdmin() {
  return Boolean(this.isAdmin);
};

/** Equivalent of Laravel's $user->can('xxx'): super admins can do everything. */
userSchema.methods.can = function can(permission) {
  if (this.isAdmin) return true;
  return this.getAllPermissions().includes(permission);
};

/** May enter the admin area at all: a super admin, or anyone holding at least one permission (IsAdmin middleware). */
userSchema.methods.hasAdminAccess = function hasAdminAccess() {
  return this.isAdmin || this.getAllPermissions().length > 0;
};

/**
 * Staff = anyone who is not a plain customer: a super admin, anyone with a role assigned, or anyone holding a
 * direct permission. Decides which app (admin panel or storefront) a signed-in user belongs to.
 * Kept separate from hasAdminAccess() so API authorization does not change.
 */
userSchema.methods.isStaff = function isStaff() {
  return Boolean(this.isAdmin || this.role || (this.permissions?.length ?? 0) > 0);
};

/** May enter Finance: a super admin, or anyone holding a finance_* permission (FinanceAccess middleware). */
userSchema.methods.hasFinanceAccess = function hasFinanceAccess() {
  return this.isAdmin || this.getAllPermissions().some((p) => p.startsWith('finance_'));
};

userSchema.plugin(numericIdPlugin);

export const User = mongoose.model('User', userSchema);
