import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { User } from '../../models/User.js';
import { linkGuestOrders } from '../../services/guestAccounts.js';
import { recordLoginAttempt } from '../../services/loginAttempts.js';
import { signChallengeToken, signRefreshToken } from '../../utils/tokens.js';
import { isEnabled as twoFactorEnabled } from '../twoFactor/twoFactor.service.js';

/**
 * Google and Facebook sign-in (port of Laravel's SocialAuthController, without Socialite).
 * Plain OAuth 2.0 "authorization code" flow:
 *   1. /redirect  sends the browser to the provider with a signed `state`; a matching nonce is kept in a cookie.
 *   2. /callback  checks state + cookie, swaps the code for a token, reads the profile, signs the customer in.
 */

/** Why a sign-in failed. The reason (never a message from the provider) is all the storefront receives. */
export class SocialLoginError extends Error {
  constructor(reason) {
    super(reason);
    this.name = 'SocialLoginError';
    this.reason = reason; // denied | failed | no_email | locked | staff | expired
  }
}

const TIMEOUT_MS = 10_000;

async function requestJson(url, options = {}) {
  let response;
  try {
    response = await fetch(url, { ...options, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    throw new SocialLoginError('failed');
  }
  if (!response.ok) throw new SocialLoginError('failed');

  try {
    return await response.json();
  } catch {
    throw new SocialLoginError('failed');
  }
}

const form = (fields) => new URLSearchParams(fields).toString();

// Facebook: no version in the URL means "the oldest Graph API version still supported", so it never expires under us.
const PROVIDERS = {
  google: {
    clientId: () => env.GOOGLE_CLIENT_ID,
    clientSecret: () => env.GOOGLE_CLIENT_SECRET,
    authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    scope: 'openid email profile',
    extraAuthorizeParams: { prompt: 'select_account' },

    async fetchProfile({ code, redirectUri, clientId, clientSecret }) {
      const token = await requestJson('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri, grant_type: 'authorization_code' }),
      });
      if (!token.access_token) throw new SocialLoginError('failed');

      const me = await requestJson('https://openidconnect.googleapis.com/v1/userinfo', {
        headers: { Authorization: `Bearer ${token.access_token}` },
      });
      return { id: String(me.sub ?? ''), name: me.name, email: me.email, verified: me.email_verified === true };
    },
  },

  facebook: {
    clientId: () => env.FACEBOOK_APP_ID,
    clientSecret: () => env.FACEBOOK_APP_SECRET,
    authorizeUrl: 'https://www.facebook.com/dialog/oauth',
    scope: 'email,public_profile',
    extraAuthorizeParams: {},

    async fetchProfile({ code, redirectUri, clientId, clientSecret }) {
      const token = await requestJson(
        `https://graph.facebook.com/oauth/access_token?${form({ client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri, code })}`
      );
      if (!token.access_token) throw new SocialLoginError('failed');

      const me = await requestJson(`https://graph.facebook.com/me?${form({ fields: 'id,name,email', access_token: token.access_token })}`);
      // Facebook only returns an email it has confirmed.
      return { id: String(me.id ?? ''), name: me.name, email: me.email, verified: Boolean(me.email) };
    },
  },
};

export const isProvider = (name) => Object.hasOwn(PROVIDERS, name);

const isConfigured = (name) => Boolean(PROVIDERS[name].clientId() && PROVIDERS[name].clientSecret());

/** { google: true, facebook: false }: which sign-in buttons the storefront should show. */
export const enabledProviders = () => Object.fromEntries(Object.keys(PROVIDERS).map((name) => [name, isConfigured(name)]));

export const isProviderEnabled = (name) => isProvider(name) && isConfigured(name);

const callbackUrl = (provider) => `${env.apiPublicUrl}/auth/social/${provider}/callback`;

/* ------------------------------------------- state ------------------------------------------- */

const STATE_SECRET = () => `${env.JWT_ACCESS_SECRET}:oauth-state`;

/** Only a path on this site: stops a crafted link from sending the customer somewhere else after sign-in. */
export const sanitizeNext = (next) => (typeof next === 'string' && /^\/(?![/\\])\S{0,300}$/.test(next) ? next : '/account');

const sameText = (a, b) => {
  const left = Buffer.from(String(a ?? ''));
  const right = Buffer.from(String(b ?? ''));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
};

function readState(state, provider, nonceCookie) {
  let payload;
  try {
    payload = jwt.verify(String(state ?? ''), STATE_SECRET());
  } catch {
    throw new SocialLoginError('expired');
  }
  // The same browser that started the sign-in must finish it.
  if (payload.p !== provider || !nonceCookie || !sameText(payload.n, nonceCookie)) throw new SocialLoginError('expired');
  return payload;
}

/** Starts a sign-in: where to send the browser, and the nonce to keep in a cookie. */
export function startSocialLogin(provider, next) {
  const config = PROVIDERS[provider];
  const nonce = crypto.randomBytes(16).toString('hex');
  const state = jwt.sign({ p: provider, n: nonce, r: sanitizeNext(next) }, STATE_SECRET(), { expiresIn: '10m' });

  const query = form({
    client_id: config.clientId(),
    redirect_uri: callbackUrl(provider),
    response_type: 'code',
    scope: config.scope,
    state,
    ...config.extraAuthorizeParams,
  });

  return { url: `${config.authorizeUrl}?${query}`, nonce };
}

/* ------------------------------------------- user ------------------------------------------- */

const withRole = (query) => query.populate('role', 'name slug permissions');

async function findOrCreateUser(provider, profile) {
  const user =
    (await withRole(User.findOne({ provider, providerId: profile.id }))) ?? (await withRole(User.findOne({ email: profile.email })));

  if (user) {
    // Staff sign in on the admin panel with email and password; a provider never reaches those accounts.
    if (user.isStaff()) throw new SocialLoginError('staff');

    // The provider just proved the customer owns this email, so a checkout-created account is theirs now.
    if (!user.provider) {
      user.provider = provider;
      user.providerId = profile.id;
    }
    if (!user.emailVerifiedAt) user.emailVerifiedAt = new Date();
    if (user.isGuest) user.isGuest = false;
    if (user.isModified()) await user.save();
    return user;
  }

  const created = await User.create({
    name: profile.name?.trim() || 'Customer',
    email: profile.email,
    provider,
    providerId: profile.id,
    emailVerifiedAt: new Date(),
    isAdmin: false,
  });
  await linkGuestOrders(created);
  return withRole(User.findById(created._id));
}

/* ------------------------------------------ callback ------------------------------------------ */

/**
 * Finishes a sign-in.
 * Resolves { next, refreshToken } for a normal sign-in, or { next, twoFactor: true, challengeToken } when the
 * account has two-factor authentication on. Throws SocialLoginError for every failure.
 */
export async function finishSocialLogin(provider, query, nonceCookie, context = {}) {
  if (query.error) throw new SocialLoginError('denied');
  if (!query.code) throw new SocialLoginError('failed');

  const state = readState(query.state, provider, nonceCookie);
  const config = PROVIDERS[provider];

  const profile = await config.fetchProfile({
    code: String(query.code),
    redirectUri: callbackUrl(provider),
    clientId: config.clientId(),
    clientSecret: config.clientSecret(),
  });

  if (!profile.id || !profile.email || !profile.verified) throw new SocialLoginError('no_email');
  profile.email = String(profile.email).trim().toLowerCase();

  const user = await findOrCreateUser(provider, profile);
  const next = sanitizeNext(state.r);

  if (user.isLocked()) {
    await recordLoginAttempt({ user, email: user.email, status: 'locked', reason: 'account_locked', context });
    throw new SocialLoginError('locked');
  }

  if (user.failedLoginAttempts > 0 || user.lockedUntil) {
    await User.updateOne({ _id: user._id }, { $set: { failedLoginAttempts: 0, lockedUntil: null } });
  }

  if (twoFactorEnabled(user)) {
    await recordLoginAttempt({ user, email: user.email, status: 'success', reason: 'two_factor_required', context });
    return { next, twoFactor: true, challengeToken: signChallengeToken(user) };
  }

  await recordLoginAttempt({ user, email: user.email, status: 'success', reason: `${provider}_login`, context });
  return { next, refreshToken: signRefreshToken(user) };
}
