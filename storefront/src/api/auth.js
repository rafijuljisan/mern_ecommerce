import { API_BASE, api, tokenStore } from '@/lib/api';

/** Stores the access token and returns the user. The refresh token arrives as an httpOnly cookie. */
async function establish(request) {
  const { data } = await request;
  tokenStore.set(data.data.accessToken);
  return data.data.user;
}

/** Resolves { user } or, when the account uses two-factor authentication, { twoFactorRequired, challengeToken }. */
export async function login(credentials) {
  const { data } = await api.post('/auth/login', credentials);
  if (data.data.twoFactorRequired) return { twoFactorRequired: true, challengeToken: data.data.challengeToken };

  tokenStore.set(data.data.accessToken);
  return { user: data.data.user };
}

export const completeTwoFactor = (payload) => establish(api.post('/auth/two-factor-challenge', payload));

export const register = (payload) => establish(api.post('/auth/register', payload));

export async function logout() {
  try {
    await api.post('/auth/logout');
  } finally {
    tokenStore.set(null);
  }
}

/* ---------------------------------------- password reset ---------------------------------------- */

export async function requestPasswordReset(email) {
  const { data } = await api.post('/auth/forgot-password', { email });
  return data.message;
}

/** { email, name } for a valid link; rejects with 404 when the link is unknown, used or expired. */
export async function fetchResetLink(token) {
  const { data } = await api.get(`/auth/password-setup/${encodeURIComponent(token)}`);
  return data.data;
}

export async function completePasswordReset({ token, password }) {
  const { data } = await api.post('/auth/password-setup', { token, password });
  return data.data;
}

/* ----------------------------------------- social login ----------------------------------------- */

export const PROVIDERS_KEY = ['auth', 'providers'];

/** { google: boolean, facebook: boolean }: only configured providers get a button. */
export async function fetchProviders() {
  const { data } = await api.get('/auth/providers');
  return data.data;
}

/** A full-page navigation: the server redirects to the provider and, afterwards, to /auth/callback. */
export const socialLoginUrl = (provider, next = '/account') =>
  `${API_BASE}/auth/social/${provider}/redirect?next=${encodeURIComponent(next)}`;
