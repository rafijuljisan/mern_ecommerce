import { api, tokenStore } from '@/lib/api';

// Everything private lives under ['account', ...] so signing out can drop it in one call without touching public data.
export const ORDERS_KEY = ['account', 'orders'];
export const ADDRESSES_KEY = ['account', 'addresses'];
export const WISHLIST_KEY = ['account', 'wishlist'];
export const TWO_FACTOR_KEY = ['account', 'two-factor'];

/* ------------------------------------------------ orders ------------------------------------------------ */

export async function fetchOrders() {
  const { data } = await api.get('/account/orders');
  return data.data;
}

/** Downloads the invoice PDF of one of the customer's own orders. */
export async function downloadInvoice(orderId, orderNumber) {
  const { data } = await api.get(`/account/orders/${encodeURIComponent(orderId)}/invoice`, { responseType: 'blob', timeout: 60_000 });

  const url = URL.createObjectURL(data);
  const link = document.createElement('a');
  link.href = url;
  link.download = `invoice-${String(orderNumber).replace(/[^A-Za-z0-9._-]/g, '_')}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/* ------------------------------------------------ profile ------------------------------------------------ */

export async function updateProfile(payload) {
  const { data } = await api.patch('/account/profile', payload);
  return data.data.user;
}

/** Resolves { avatar, avatarUrls }. */
export async function uploadAvatar(file) {
  const body = new FormData();
  body.append('files', file);
  const { data } = await api.post('/account/avatar', body);
  return data.data;
}

/* ------------------------------------------------ password ------------------------------------------------ */

// Both calls sign every other device out and return fresh tokens for this one.
async function withNewSession(request) {
  const { data } = await request;
  tokenStore.set(data.data.accessToken);
  return data.data.user;
}

export const changePassword = (payload) => withNewSession(api.put('/account/password', payload));

/** For accounts created with Google or Facebook, which have no password yet. */
export const setPassword = (payload) => withNewSession(api.post('/account/password/set', payload));

export async function requestDeletion(confirmText) {
  const { data } = await api.post('/account/deletion-request', { confirmText });
  return data.message;
}

/* ------------------------------------------------ addresses ------------------------------------------------ */

export async function fetchAddresses() {
  const { data } = await api.get('/account/addresses');
  return data.data;
}

export async function saveAddress({ id, ...payload }) {
  const { data } = id ? await api.put(`/account/addresses/${id}`, payload) : await api.post('/account/addresses', payload);
  return data.data;
}

export async function makeDefaultAddress(id) {
  const { data } = await api.post(`/account/addresses/${id}/default`);
  return data.data;
}

export async function deleteAddress(id) {
  await api.delete(`/account/addresses/${id}`);
}

/* ------------------------------------------------ wishlist ------------------------------------------------ */

export async function fetchWishlist() {
  const { data } = await api.get('/account/wishlist');
  return data.data;
}

export async function removeFromWishlist(productId) {
  await api.delete(`/account/wishlist/${productId}`);
}

/* --------------------------------------------- two-factor --------------------------------------------- */

/** { enabled, pending, recoveryCodesRemaining, hasPassword } */
export async function fetchTwoFactorStatus() {
  const { data } = await api.get('/account/two-factor');
  return data.data;
}

/** { secret, otpauthUrl, qrCode } */
export async function beginTwoFactor() {
  const { data } = await api.post('/account/two-factor');
  return data.data;
}

/** Resolves { recoveryCodes }, shown to the customer only this once. */
export async function confirmTwoFactor(code) {
  const { data } = await api.post('/account/two-factor/confirm', { code });
  return data.data;
}

/** `credentials` is { password } or, for accounts without a password, { code }. */
export async function disableTwoFactor(credentials) {
  await api.post('/account/two-factor/disable', credentials);
}

export async function regenerateRecoveryCodes(credentials) {
  const { data } = await api.post('/account/two-factor/recovery-codes', credentials);
  return data.data;
}
