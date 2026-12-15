import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { User } from '../models/User.js';

const PLACEHOLDER_DOMAIN = '@guest.local';
const isPlaceholder = (email) => String(email ?? '').endsWith(PLACEHOLDER_DOMAIN);

/** Checkout-created accounts without a real email get a placeholder like guest_017…@guest.local. */
export const GUEST_EMAIL_DOMAIN = PLACEHOLDER_DOMAIN;
export const isGuestEmail = isPlaceholder;
const rand = (bytes) => crypto.randomBytes(bytes).toString('hex');

/** "rahim@gmail.com" -> "r****@gmail.com" */
export function maskEmail(email) {
  const [local = '', domain = ''] = String(email).split('@');
  return `${local.slice(0, 1)}${'*'.repeat(Math.max(local.length - 1, 3))}@${domain}`;
}

/** Guests without an email get a non-deliverable placeholder so account creation never fails. */
const placeholderEmail = (phone) => `guest_${phone || rand(4)}_${rand(3)}${PLACEHOLDER_DOMAIN}`;

async function fill(user, email, phone, session) {
  let dirty = false;

  if (!user.phone && phone) {
    user.phone = phone;
    dirty = true;
  }

  // A real email replaces the placeholder given to a guest earlier (unless another account owns it).
  if (email && (!user.email || isPlaceholder(user.email))) {
    const taken = await User.exists({ email, _id: { $ne: user._id } }).session(session);
    if (!taken) {
      user.email = email;
      dirty = true;
    }
  }

  if (dirty) await user.save({ session });
  return { status: 'resolved', user };
}

async function create({ name, email, phone }, session) {
  const [user] = await User.create(
    [
      {
        name,
        email: email ?? placeholderEmail(phone),
        phone: phone ?? undefined,
        password: rand(24), // never used to log in; hashed by the model
        isAdmin: false,
        isGuest: true, // registering with this email claims the account (see guestAccounts.js)
      },
    ],
    { session }
  );
  return { status: 'resolved', user };
}

/**
 * Turns a guest checkout's name/email/phone into a User: matches an existing customer by
 * phone OR email, creates one when nothing matches, and reports a "conflict" when phone and
 * email belong to two DIFFERENT accounts so the customer can choose.
 *
 * `phone` must already be normalised (01XXXXXXXXX).
 * choice (only used for a conflict): 'phone' | 'email' | 'new'
 *   'new' creates a separate account with a placeholder email and no phone, because both
 *   identifiers are already owned by other accounts.
 *
 * @returns {{status: 'resolved', user: object} | {status: 'conflict', maskedEmail: string}}
 */
export async function resolveCustomer({ name, email = null, phone = null, choice = null }) {
  const mail = email ? String(email).trim().toLowerCase() : null;

  return mongoose.connection.transaction(async (session) => {
    // One after the other: two parallel first operations cannot both start the transaction.
    const phoneUser = phone ? await User.findOne({ phone }).session(session) : null;
    const emailUser = mail ? await User.findOne({ email: mail }).session(session) : null;

    if (phoneUser && emailUser && !phoneUser._id.equals(emailUser._id)) {
      if (choice === 'phone') return fill(phoneUser, mail, phone, session);
      if (choice === 'email') return fill(emailUser, mail, phone, session);
      if (choice === 'new') return create({ name, email: null, phone: null }, session);
      return { status: 'conflict', maskedEmail: maskEmail(emailUser.email) };
    }

    const existing = phoneUser ?? emailUser;
    if (existing) return fill(existing, mail, phone, session);

    return create({ name, email: mail, phone }, session);
  });
}
