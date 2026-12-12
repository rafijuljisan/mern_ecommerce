import { api } from '@/lib/api';

export const PUBLIC_SETTINGS_KEY = ['settings', 'public'];

/** Flat { key: value } object of every setting flagged public in the admin. */
export async function fetchPublicSettings() {
  const { data } = await api.get('/settings/public');
  return data.data ?? {};
}