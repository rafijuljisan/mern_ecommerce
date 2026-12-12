import { api, tokenStore } from '@/lib/api';

/** Runs a login/register request and keeps the access token in memory. */
async function establishSession(request) {
  const { data } = await request;
  tokenStore.set(data.data.accessToken);
  return data.data; // { user, accessToken }
}

/** Resolves { user, accessToken }, or { twoFactorRequired: true, challengeToken } when a code is still needed. */
export async function login(credentials) {
  const { data } = await api.post('/auth/login', credentials);
  if (data.data.twoFactorRequired) return { twoFactorRequired: true, challengeToken: data.data.challengeToken };

  tokenStore.set(data.data.accessToken);
  return data.data;
}

/** Second sign-in step: { challengeToken, code } or { challengeToken, recoveryCode }. */
export const completeTwoFactor = (payload) => establishSession(api.post('/auth/two-factor-challenge', payload));

export const register = (payload) => establishSession(api.post('/auth/register', payload));

export async function logout() {
  try {
    await api.post('/auth/logout');
  } finally {
    tokenStore.set(null);
  }
}

export async function logoutAll() {
  try {
    await api.post('/auth/logout-all');
  } finally {
    tokenStore.set(null);
  }
}

/** Who a one-time password link belongs to. Rejects when the link is invalid or expired. */
export async function fetchPasswordSetup(token) {
  const { data } = await api.get(`/auth/password-setup/${encodeURIComponent(token)}`);
  return data.data; // { name, email, purpose, expiresAt }
}

export async function completePasswordSetup({ token, password }) {
  const { data } = await api.post('/auth/password-setup', { token, password });
  return data;
}