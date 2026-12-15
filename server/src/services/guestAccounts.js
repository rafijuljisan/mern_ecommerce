import { env } from '../config/env.js';
import { Order } from '../models/Order.js';
import { normalizeBdPhone } from '../utils/bdPhone.js';
import { logActivity } from './activityLog.js';

/**
 * Checkout creates an account for every guest (see customerResolver.js) and flags it `isGuest`.
 * Registering with that email "claims" the account, so the customer finds their past orders.
 *
 * Only accounts that are still unclaimed guests can be claimed: never staff, never an account
 * that has a role, a social link or two-factor authentication. The flag is cleared by the User
 * model as soon as any password is set, so a claimed account can never be claimed twice.
 */
export const canClaimGuestAccount = (user) =>
  env.CLAIM_GUEST_ACCOUNTS &&
  user.isGuest === true &&
  !user.isAdmin &&
  !user.role &&
  !(user.permissions?.length > 0) &&
  !user.provider &&
  !user.twoFactor?.confirmedAt;

/** Gives the guest account its owner's name and password. The User pre-save hook hashes the password and clears `isGuest`. */
export async function claimGuestAccount(user, { name, phone, password }) {
  user.name = name;
  user.password = password;

  const normalizedPhone = phone ? normalizeBdPhone(phone) : null;
  if (!user.phone && normalizedPhone) user.phone = normalizedPhone;

  user.failedLoginAttempts = 0;
  user.lockedUntil = null;
  user.tokenVersion += 1; // signs out any session that was open before the claim
  await user.save();

  await logActivity({
    logName: 'auth',
    event: 'guest_account_claimed',
    description: 'Registered with the email of a checkout-created account and claimed it',
    subject: { type: 'User', id: user._id, label: user.email },
    causer: { id: user._id, name: user.name },
  });

  return user;
}

/** Laravel's RegisteredUserController: old orders placed with this email and no account become the customer's. */
export async function linkGuestOrders(user) {
  if (!user.email) return 0;

  const { modifiedCount } = await Order.updateMany({ customerEmail: user.email, user: null }, { $set: { user: user._id } });
  return modifiedCount;
}
