import { api } from '@/lib/api';

/** Saves this browser's push token for the signed-in admin. */
export async function registerDeviceToken(token) {
  await api.post('/admin/device-tokens', { token });
}

export async function unregisterDeviceToken(token) {
  await api.delete('/admin/device-tokens', { data: { token } });
}

/** Asks the server to push a test message to the admin's devices. Resolves { devices }. */
export async function sendTestPush() {
  const { data } = await api.post('/admin/device-tokens/test');
  return data.data;
}