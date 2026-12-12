import { api, tokenStore } from '@/lib/api';

export const TWO_FACTOR_KEY = ['account', 'two-factor'];

export async function updateProfile(payload) {
  const { data } = await api.patch('/account/profile', payload);
  return data.data.user;
}

/** Saves the new photo right away. Resolves { avatar, avatarUrls }. */
export async function uploadAvatar(file) {
  const body = new FormData();
  body.append('files', file);
  const { data } = await api.post('/account/avatar', body);
  return data.data;
}

/** Changing a password signs out every other device and returns a fresh session for this one. */
async function passwordRequest(request) {
  const { data } = await request;
  tokenStore.set(data.data.accessToken);
  return { user: data.data.user, message: data.message };
}

export const changePassword = (payload) => passwordRequest(api.put('/account/password', payload));
export const setPassword = (payload) => passwordRequest(api.post('/account/password/set', payload));

/** { enabled, pending, recoveryCodesRemaining, hasPassword } */
export async function fetchTwoFactorStatus() {
  const { data } = await api.get('/account/two-factor');
  return data.data;
}

/** Resolves { secret, otpauthUrl, qrCode } (qrCode is an image data URL). */
export async function beginTwoFactor() {
  const { data } = await api.post('/account/two-factor');
  return data.data;
}

/** Resolves { recoveryCodes }, shown only once. */
export async function confirmTwoFactor(code) {
  const { data } = await api.post('/account/two-factor/confirm', { code });
  return data.data;
}

export async function disableTwoFactor(credentials) {
  const { data } = await api.post('/account/two-factor/disable', credentials);
  return data;
}

export async function regenerateRecoveryCodes(credentials) {
  const { data } = await api.post('/account/two-factor/recovery-codes', credentials);
  return data.data;
}