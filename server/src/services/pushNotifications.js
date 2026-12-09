import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config/env.js';
import { DeviceToken } from '../models/DeviceToken.js';

/**
 * Mobile push through FCM HTTP v1 (port of PushNotificationService.php, without firebase-admin).
 * Authentication is the standard service-account flow: a JWT signed with the account's private key
 * is exchanged for a short-lived OAuth token. Failures are logged and swallowed, so a push problem can
 * never break order placement. A token FCM reports as UNREGISTERED is deleted.
 */
const ANDROID_CHANNEL_ID = 'orders'; // must match the channel id created in the Flutter app
const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';
const DEFAULT_TOKEN_URI = 'https://oauth2.googleapis.com/token';
const BATCH_SIZE = 10;

let account = null;

/** The service-account JSON from FIREBASE_CREDENTIALS (a file path), or null when missing / unusable. */
function serviceAccount() {
  if (account) return account;
  if (!env.FIREBASE_CREDENTIALS) return null;

  try {
    const parsed = JSON.parse(fs.readFileSync(path.resolve(env.FIREBASE_CREDENTIALS), 'utf8'));
    if (!parsed.client_email || !parsed.private_key || !parsed.project_id) throw new Error('missing client_email, private_key or project_id');
    account = { ...parsed, token_uri: parsed.token_uri || DEFAULT_TOKEN_URI };
    return account;
  } catch (err) {
    console.warn(`Firebase credentials unusable (${env.FIREBASE_CREDENTIALS}): ${err.message}`);
    return null;
  }
}

export const isConfigured = () => serviceAccount() !== null;

/* ------------------------------------ OAuth token ------------------------------------ */

let cached = null; // { token, expiresAt }
let inflight = null;

const base64url = (input) => Buffer.from(input).toString('base64url');

async function fetchAccessToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${base64url(
    JSON.stringify({ iss: sa.client_email, scope: SCOPE, aud: sa.token_uri, iat: now, exp: now + 3600 })
  )}`;
  const signature = crypto.createSign('RSA-SHA256').update(unsigned).sign(sa.private_key).toString('base64url');

  const response = await fetch(sa.token_uri, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${signature}` }),
    signal: AbortSignal.timeout(10_000),
  });
  const body = await response.json().catch(() => ({}));

  if (!response.ok || !body.access_token) {
    throw new Error(`Google OAuth failed (${response.status}): ${body.error_description ?? body.error ?? 'no access token returned'}`);
  }
  return { token: body.access_token, expiresAt: Date.now() + (Number(body.expires_in) || 3600) * 1000 };
}

/** Cached for ~1 hour; concurrent callers share one refresh. */
async function accessToken(sa, { force = false } = {}) {
  if (!force && cached && cached.expiresAt - 60_000 > Date.now()) return cached.token;

  if (!inflight) {
    inflight = fetchAccessToken(sa)
      .then((fresh) => {
        cached = fresh;
        return fresh;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return (await inflight).token;
}

/* ------------------------------------- sending ------------------------------------- */

/** FCM data payload values must all be strings. */
const stringifyData = (data) =>
  Object.fromEntries(
    Object.entries(data).map(([key, value]) => [
      key,
      value === null || value === undefined ? '' : ['string', 'number', 'boolean'].includes(typeof value) ? String(value) : JSON.stringify(value),
    ])
  );

function buildMessage(token, { title, body, data, link }) {
  return {
    token,
    notification: { title, body },
    data,
    android: { priority: 'HIGH', notification: { channel_id: ANDROID_CHANNEL_ID, sound: 'default' } },
    // Web-only options (ignored by Android / iOS). FCM rejects non-HTTPS links, so a link is only set for https.
    webpush: { headers: { Urgency: 'high' }, ...(link ? { fcm_options: { link } } : {}) },
  };
}

async function sendMessage(sa, message, retry = true) {
  const response = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await accessToken(sa)}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ message }),
    signal: AbortSignal.timeout(10_000),
  });
  if (response.ok) return { ok: true };

  // The cached OAuth token was revoked or expired early: refresh once and try again.
  if (response.status === 401 && retry) {
    await accessToken(sa, { force: true });
    return sendMessage(sa, message, false);
  }

  const body = await response.json().catch(() => ({}));
  const errorCode = body.error?.details?.find((detail) => detail.errorCode)?.errorCode ?? null;
  return { ok: false, unregistered: errorCode === 'UNREGISTERED', message: `${body.error?.message ?? 'FCM error'} (HTTP ${response.status})` };
}

/**
 * Pushes one notification to every device of one user. Never throws.
 * @param {{ title: string, body: string, data?: object }} message
 */
export async function pushToUser(userId, { title, body, data = {} }) {
  try {
    const rows = await DeviceToken.find({ user: userId }).select('token').lean();
    const tokens = [...new Set(rows.map((row) => row.token).filter(Boolean))];
    if (!tokens.length) return;

    const sa = serviceAccount();
    if (!sa) {
      console.info('Push notification skipped (Firebase not configured)', { title, tokens: tokens.length });
      return;
    }

    const payload = { title, body, data: stringifyData(data), link: typeof data.url === 'string' && data.url.startsWith('https://') ? data.url : null };

    for (let i = 0; i < tokens.length; i += BATCH_SIZE) {
      // eslint-disable-next-line no-await-in-loop
      await Promise.all(
        tokens.slice(i, i + BATCH_SIZE).map(async (token) => {
          try {
            const result = await sendMessage(sa, buildMessage(token, payload));
            if (result.ok) return;

            // The token is no longer valid (app uninstalled / token rotated).
            if (result.unregistered) await DeviceToken.deleteOne({ token });
            else console.warn('Push send failed for one token:', result.message);
          } catch (err) {
            console.warn('Push send failed for one token:', err.message);
          }
        })
      );
    }
  } catch (err) {
    console.error('Push notification failed:', err.message);
  }
}