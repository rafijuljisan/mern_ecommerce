import { api, tokenStore } from '@/lib/api';

/** Runs a login/register request and keeps the access token in memory. */
async function establishSession(request) {
  const { data } = await request;
  tokenStore.set(data.data.accessToken);
  return data.data; // { user, accessToken }
}

export const login = (credentials) => establishSession(api.post('/auth/login', credentials));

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