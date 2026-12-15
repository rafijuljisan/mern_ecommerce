import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { PasswordToken } from '../models/PasswordToken.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { availableIn, hit, tooManyAttempts } from '../utils/rateLimiter.js';
import { isGuestEmail } from './customerResolver.js';
import { escapeHtml, isMailEnabled, sendMail } from './mailer.js';
import { hashToken } from './passwordLinks.js';

const MAX_REQUESTS = 3;
const WINDOW_SECONDS = 15 * 60;

/**
 * "Forgot password" for customers. The caller always gets the same answer whether or not the email
 * has an account, so the form cannot be used to find out who is registered. Staff accounts are
 * skipped on purpose: their resets are issued by an administrator.
 *
 * The link opens the storefront's /reset-password/:token page, which finishes through the existing
 * GET/POST /api/auth/password-setup endpoints.
 */
export async function requestCustomerPasswordReset(rawEmail) {
  if (!isMailEnabled()) {
    throw new ApiError(503, 'Password reset by email is not available right now. Please contact us for help.');
  }

  const email = String(rawEmail).trim().toLowerCase();

  // Counted per email whether or not the account exists, so the limit itself reveals nothing.
  const key = `forgot-password:${email}`;
  if (tooManyAttempts(key, MAX_REQUESTS)) {
    throw new ApiError(429, `Too many requests. Please try again in ${Math.max(1, Math.ceil(availableIn(key) / 60))} minute(s).`);
  }
  hit(key, WINDOW_SECONDS);

  const user = await User.findOne({ email }).populate('role', 'name slug permissions');
  if (!user || isGuestEmail(user.email) || user.hasAdminAccess()) return;

  await PasswordToken.deleteMany({ user: user._id, usedAt: null });

  const raw = crypto.randomBytes(32).toString('base64url');
  await PasswordToken.create({
    user: user._id,
    tokenHash: hashToken(raw),
    purpose: 'reset',
    expiresAt: new Date(Date.now() + env.CUSTOMER_RESET_MINUTES * 60_000),
  });

  const url = `${env.storefrontUrl}/reset-password/${raw}`;
  const appName = env.MAIL_FROM_NAME;
  const expires = `This link expires in ${env.CUSTOMER_RESET_MINUTES} minutes and can be used once.`;

  // Not awaited: sending is slower than not sending, and that difference must not show to the caller.
  void sendMail({
    to: user.email,
    subject: `Reset your ${appName} password`,
    text: `Hi ${user.name},\n\nWe received a request to reset the password of your ${appName} account.\n\n${url}\n\n${expires}\nIf you did not ask for this, you can ignore this email.`,
    html: [
      `<p>Hi ${escapeHtml(user.name)},</p>`,
      `<p>We received a request to reset the password of your ${escapeHtml(appName)} account.</p>`,
      `<p><a href="${escapeHtml(url)}" style="display:inline-block;padding:10px 18px;background:#4f46e5;color:#ffffff;border-radius:6px;text-decoration:none;font-weight:600">Reset my password</a></p>`,
      `<p style="color:#64748b;font-size:13px">${escapeHtml(expires)}<br>If the button does not work, open this address:<br>${escapeHtml(url)}</p>`,
      '<p style="color:#64748b;font-size:13px">If you did not ask for this, you can ignore this email.</p>',
    ].join(''),
  });
}
