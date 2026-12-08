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