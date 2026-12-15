import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { PasswordToken } from '../models/PasswordToken.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { logActivity } from './activityLog.js';
import { escapeHtml, sendMail } from './mailer.js';

const INVALID_LINK = 'This link is invalid or has expired. Ask an administrator for a new one.';

export const hashToken = (raw) => crypto.createHash('sha256').update(String(raw)).digest('hex');

/**
 * Creates a fresh one-time password link for the user. Earlier unused links stop working.
 * Returns { url, expiresAt, purpose }. The raw token is never stored.
 */
export async function issuePasswordLink(user, purpose, createdBy = null) {
  await PasswordToken.deleteMany({ user: user._id, usedAt: null });

  const raw = crypto.randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + env.PASSWORD_LINK_HOURS * 3_600_000);

  await PasswordToken.create({ user: user._id, tokenHash: hashToken(raw), purpose, expiresAt, createdBy });

  return { url: `${env.adminUrl}/set-password/${raw}`, expiresAt, purpose };
}

/** Emails the link when SMTP is configured. Resolves true when the mail server accepted it. */
export function emailPasswordLink(user, link) {
  const invite = link.purpose === 'invite';
  const appName = env.MAIL_FROM_NAME;
  const subject = invite ? `You're invited to the ${appName} admin panel` : `Set a new password for ${appName}`;
  const intro = invite
    ? `An administrator created a staff account for you on ${appName}. Choose a password to activate it.`
    : `An administrator requested a password reset for your ${appName} account.`;
  const expires = `This link expires in ${env.PASSWORD_LINK_HOURS} hours and can be used once.`;
  const button = invite ? 'Set up my account' : 'Set a new password';

  return sendMail({
    to: user.email,
    subject,
    text: `Hi ${user.name},\n\n${intro}\n\n${link.url}\n\n${expires}\nIf you did not expect this email, you can ignore it.`,
    html: [
      `<p>Hi ${escapeHtml(user.name)},</p>`,
      `<p>${escapeHtml(intro)}</p>`,
      `<p><a href="${escapeHtml(link.url)}" style="display:inline-block;padding:10px 18px;background:#4f46e5;color:#ffffff;border-radius:6px;text-decoration:none;font-weight:600">${button}</a></p>`,
      `<p style="color:#64748b;font-size:13px">${escapeHtml(expires)}<br>If the button does not work, open this address:<br>${escapeHtml(link.url)}</p>`,
      '<p style="color:#64748b;font-size:13px">If you did not expect this email, you can ignore it.</p>',
    ].join(''),
  });
}

function findActiveToken(raw) {
  if (!raw) return null;
  return PasswordToken.findOne({ tokenHash: hashToken(raw), usedAt: null, expiresAt: { $gt: new Date() } });
}

/** What the "Set password" page shows before the user types anything. */
export async function inspectPasswordLink(raw) {
  const token = await findActiveToken(raw);
  const user = token ? await User.findById(token.user).select('name email').lean() : null;
  if (!user) throw ApiError.notFound(INVALID_LINK);

  return { name: user.name, email: user.email, purpose: token.purpose, expiresAt: token.expiresAt };
}

/** Sets the password, signs the account out on every device and burns the link. */
export async function completePasswordLink(raw, password) {
  const token = await findActiveToken(raw);
  if (!token) throw ApiError.notFound(INVALID_LINK);

  // Claim the link atomically so two parallel submits cannot both use it.
  const claimed = await PasswordToken.findOneAndUpdate(
    { _id: token._id, usedAt: null },
    { $set: { usedAt: new Date() } }
  );
  if (!claimed) throw ApiError.notFound(INVALID_LINK);

  const user = await User.findById(token.user);
  if (!user) throw ApiError.notFound(INVALID_LINK);

  user.password = password; // hashed by the User pre-save hook
  user.failedLoginAttempts = 0;
  user.lockedUntil = null;
  user.tokenVersion += 1;
  await user.save();

  await PasswordToken.deleteMany({ user: user._id, usedAt: null });

  const invite = token.purpose === 'invite';
  await logActivity({
    logName: 'auth',
    event: invite ? 'invitation_accepted' : 'password_reset',
    description: invite ? 'Set a password from an invitation link' : 'Reset the password with a one-time link',
    subject: { type: 'User', id: user._id, label: user.email },
    causer: { id: user._id, name: user.name },
  });

  return { email: user.email };
}