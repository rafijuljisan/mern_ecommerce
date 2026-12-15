import { env } from '../../config/env.js';
import { requestInfo } from '../../services/loginAttempts.js';
import { requestCustomerPasswordReset } from '../../services/customerPasswordReset.js';
import { ApiError } from '../../utils/ApiError.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { setRefreshCookie } from '../../utils/tokens.js';
import {
  SocialLoginError,
  enabledProviders,
  finishSocialLogin,
  isProvider,
  isProviderEnabled,
  sanitizeNext,
  startSocialLogin,
} from './auth.social.service.js';

/** Customer-facing sign-in extras: forgot password and Google / Facebook. */

const NONCE_COOKIE = 'oauth_nonce';
const nonceCookie = {
  httpOnly: true,
  secure: env.isProd,
  sameSite: 'lax', // the provider sends the browser back with a top-level GET, which Lax allows
  path: '/api/auth/social',
};

/** Where the storefront's /auth/callback page picks the sign-in up. Only reason codes travel in the URL. */
const callbackPage = (params, hash = '') => `${env.storefrontUrl}/auth/callback?${new URLSearchParams(params)}${hash}`;

export const forgotPassword = asyncHandler(async (req, res) => {
  await requestCustomerPasswordReset(req.body.email);
  res.json({ success: true, message: 'If an account exists for that email, we have sent a link to reset the password.' });
});

/** Public: which provider buttons to show. */
export const providers = asyncHandler(async (_req, res) => {
  res.json({ success: true, data: enabledProviders() });
});

export const socialRedirect = asyncHandler(async (req, res) => {
  const { provider } = req.params;
  if (!isProvider(provider)) throw ApiError.notFound();
  if (!isProviderEnabled(provider)) return res.redirect(callbackPage({ status: 'error', reason: 'unavailable' }));

  const { url, nonce } = startSocialLogin(provider, sanitizeNext(req.query.next));
  res.cookie(NONCE_COOKIE, nonce, { ...nonceCookie, maxAge: 10 * 60_000 });
  res.redirect(url);
});

export const socialCallback = asyncHandler(async (req, res) => {
  const { provider } = req.params;
  if (!isProvider(provider)) throw ApiError.notFound();

  const nonce = req.cookies?.[NONCE_COOKIE];
  res.clearCookie(NONCE_COOKIE, nonceCookie);

  try {
    const result = await finishSocialLogin(provider, req.query, nonce, requestInfo(req));

    if (result.twoFactor) {
      // The short-lived challenge token goes in the URL fragment: it never reaches a server log or a Referer header.
      return res.redirect(callbackPage({ status: 'two-factor', next: result.next }, `#ct=${encodeURIComponent(result.challengeToken)}`));
    }

    setRefreshCookie(res, result.refreshToken);
    return res.redirect(callbackPage({ status: 'ok', next: result.next }));
  } catch (error) {
    if (!(error instanceof SocialLoginError)) console.error(`Social login (${provider}) failed:`, error);
    return res.redirect(callbackPage({ status: 'error', reason: error instanceof SocialLoginError ? error.reason : 'failed' }));
  }
});
