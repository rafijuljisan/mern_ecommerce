import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { ApiToken } from '../models/ApiToken.js';
import { User } from '../models/User.js';

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

/**
 * Issues a token for one device. Logging in again on the same device replaces its old token
 * instead of piling up unused ones (same as the Laravel app). Format: "<id>|<secret>".
 */
export async function issueToken(user, deviceName = 'mobile-app') {
  const name = String(deviceName || 'mobile-app').slice(0, 255);
  await ApiToken.deleteMany({ user: user._id, name });

  const secret = crypto.randomBytes(32).toString('hex');
  const doc = await ApiToken.create({ user: user._id, name, tokenHash: sha256(secret) });
  return `${doc.id}|${secret}`;
}

export function parseToken(raw) {
  const [id, secret, ...rest] = String(raw ?? '').split('|');
  if (!id || !secret || rest.length || !mongoose.isValidObjectId(id)) return null;
  return { id, secret };
}

/** Returns { user, token } for a valid token, otherwise null. */
export async function findByToken(raw) {
  const parsed = parseToken(raw);
  if (!parsed) return null;

  const token = await ApiToken.findById(parsed.id);
  if (!token) return null;

  const expected = Buffer.from(token.tokenHash, 'hex');
  const actual = Buffer.from(sha256(parsed.secret), 'hex');
  if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) return null;

  const user = await User.findById(token.user).populate('role', 'name slug permissions');
  if (!user) return null;

  // Keep "last used" fresh without writing on every single request.
  if (!token.lastUsedAt || Date.now() - token.lastUsedAt.getTime() > 60_000) {
    ApiToken.updateOne({ _id: token._id }, { $set: { lastUsedAt: new Date() } }).catch(() => {});
  }
  return { user, token };
}

export const revokeToken = (token) => ApiToken.deleteOne({ _id: token._id });
