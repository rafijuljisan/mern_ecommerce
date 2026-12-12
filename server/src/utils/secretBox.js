import crypto from 'node:crypto';
import { env } from '../config/env.js';

/** AES-256-GCM encryption for secrets stored in the database (the 2FA secret). */
const key = () => crypto.createHash('sha256').update(env.TWO_FACTOR_KEY || env.JWT_REFRESH_SECRET).digest();

export function encrypt(plainText) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const encrypted = Buffer.concat([cipher.update(String(plainText), 'utf8'), cipher.final()]);

  return `v1:${iv.toString('base64')}:${cipher.getAuthTag().toString('base64')}:${encrypted.toString('base64')}`;
}

/** Values without the "v1:" prefix are returned as they are (secrets imported from Laravel in plain text). */
export function decrypt(payload) {
  const text = String(payload);
  if (!text.startsWith('v1:')) return text;

  const [, iv, tag, data] = text.split(':');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key(), Buffer.from(iv, 'base64'));
  decipher.setAuthTag(Buffer.from(tag, 'base64'));

  return Buffer.concat([decipher.update(Buffer.from(data, 'base64')), decipher.final()]).toString('utf8');
}