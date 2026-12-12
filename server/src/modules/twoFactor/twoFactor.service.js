import crypto from 'node:crypto';
import QRCode from 'qrcode';
import { env } from '../../config/env.js';
import { User } from '../../models/User.js';
import { logActivity } from '../../services/activityLog.js';
import { ApiError } from '../../utils/ApiError.js';
import { decrypt, encrypt } from '../../utils/secretBox.js';
import { generateSecret, otpauthUrl, verifyTotp } from '../../utils/totp.js';

const RECOVERY_CODE_COUNT = 8;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no look-alike characters

const fieldError = (field, message) => new ApiError(422, message, [{ field, message }]);

export const isEnabled = (user) => Boolean(user.twoFactor?.confirmedAt);

const loadWithSecrets = (id) => User.findById(id).select('+password +twoFactor.secret +twoFactor.recoveryCodes');

const audit = (user, event, description) =>
  logActivity({
    logName: 'auth',
    event,
    description,
    subject: { type: 'User', id: user._id, label: user.email },
    causer: { id: user._id, name: user.name },
  });

/* ---------------------------------------- codes ---------------------------------------- */

// Last accepted 30-second step per user: a code cannot be used twice.
const usedSteps = new Map();

function acceptCode(user, code) {
  const stored = user.twoFactor?.secret;
  if (!stored) return false;

  let secret;
  try {
    secret = decrypt(stored);
  } catch {
    return false;
  }

  let step;
  try {
    step = verifyTotp(secret, code);
  } catch {
    return false;
  }
  if (step === null) return false;

  const key = String(user._id);
  if ((usedSteps.get(key) ?? 0) >= step) return false;

  usedSteps.set(key, step);
  if (usedSteps.size > 5000) usedSteps.clear();
  return true;
}

const hashRecovery = (code) =>
  crypto.createHash('sha256').update(String(code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')).digest('hex');

const chunk = () => Array.from({ length: 5 }, () => CODE_CHARS[crypto.randomInt(CODE_CHARS.length)]).join('');

function generateRecoveryCodes() {
  const plain = Array.from({ length: RECOVERY_CODE_COUNT }, () => `${chunk()}-${chunk()}`);
  return { plain, hashed: plain.map(hashRecovery) };
}

/** Password when the account has one, otherwise a fresh authenticator code. */
async function assertReauth(user, { password, code }) {
  if (user.password) {
    if (!password || !(await user.comparePassword(password))) throw fieldError('password', 'The password is incorrect.');
    return;
  }
  if (!code || !acceptCode(user, code)) throw fieldError('code', 'Enter a valid code from your authenticator app.');
}

/* ------------------------------------- setup / manage ------------------------------------- */

export async function status(userId) {
  const user = await loadWithSecrets(userId);
  const enabled = isEnabled(user);

  return {
    enabled,
    pending: Boolean(user.twoFactor?.secret) && !enabled,
    recoveryCodesRemaining: user.twoFactor?.recoveryCodes?.length ?? 0,
    hasPassword: Boolean(user.password),
  };
}

/** Starts (or restarts) setup. Nothing is active until a code from the app is confirmed. */
export async function begin(userId) {
  const user = await loadWithSecrets(userId);
  if (isEnabled(user)) {
    throw new ApiError(409, 'Two-factor authentication is already on. Turn it off first to set it up again.');
  }

  const secret = generateSecret();
  await User.updateOne(
    { _id: user._id },
    { $set: { 'twoFactor.secret': encrypt(secret), 'twoFactor.recoveryCodes': [] }, $unset: { 'twoFactor.confirmedAt': '' } }
  );

  const url = otpauthUrl({ issuer: env.TWO_FACTOR_ISSUER, account: user.email, secret });
  return { secret, otpauthUrl: url, qrCode: await QRCode.toDataURL(url, { margin: 1, width: 220 }) };
}

/** Confirms setup with the first code; returns the recovery codes, shown to the user only this once. */
export async function confirm(userId, code) {
  const user = await loadWithSecrets(userId);
  if (isEnabled(user)) throw new ApiError(409, 'Two-factor authentication is already on.');
  if (!user.twoFactor?.secret) throw new ApiError(422, 'Start the setup first.');
  if (!acceptCode(user, code)) throw fieldError('code', 'The provided two-factor code is invalid.');

  const { plain, hashed } = generateRecoveryCodes();
  await User.updateOne({ _id: user._id }, { $set: { 'twoFactor.confirmedAt': new Date(), 'twoFactor.recoveryCodes': hashed } });

  await audit(user, 'two_factor_enabled', 'Turned on two-factor authentication');
  return { recoveryCodes: plain };
}

export async function disable(userId, credentials) {
  const user = await loadWithSecrets(userId);
  await assertReauth(user, credentials);

  await User.updateOne(
    { _id: user._id },
    { $unset: { 'twoFactor.secret': '', 'twoFactor.recoveryCodes': '', 'twoFactor.confirmedAt': '' } }
  );

  await audit(user, 'two_factor_disabled', 'Turned off two-factor authentication');
  return {};
}

export async function regenerateRecoveryCodes(userId, credentials) {
  const user = await loadWithSecrets(userId);
  if (!isEnabled(user)) throw new ApiError(422, 'Two-factor authentication is not on.');
  await assertReauth(user, credentials);

  const { plain, hashed } = generateRecoveryCodes();
  await User.updateOne({ _id: user._id }, { $set: { 'twoFactor.recoveryCodes': hashed } });

  await audit(user, 'recovery_codes_regenerated', 'Generated new recovery codes');
  return { recoveryCodes: plain };
}

/* ---------------------------------------- sign-in ---------------------------------------- */

/**
 * Checks the second step of a login. `user` must be loaded with the 2FA secret and recovery codes.
 * Returns { ok, kind: 'code' | 'recovery' }. A recovery code works once.
 */
export async function verifyChallenge(user, { code, recoveryCode }) {
  if (recoveryCode) {
    const stored = user.twoFactor?.recoveryCodes ?? [];
    const typed = String(recoveryCode).trim();
    // Hashed codes (this app) or plain-text codes imported from Laravel.
    const match = [hashRecovery(typed), typed].find((candidate) => stored.includes(candidate));
    if (!match) return { ok: false, kind: 'recovery' };

    const { modifiedCount } = await User.updateOne(
      { _id: user._id, 'twoFactor.recoveryCodes': match },
      { $pull: { 'twoFactor.recoveryCodes': match } }
    );
    return { ok: modifiedCount === 1, kind: 'recovery' };
  }

  return { ok: acceptCode(user, code), kind: 'code' };
}