import { api } from '@/lib/api';

export const SETTINGS_KEY = ['admin', 'settings'];
export const PUBLIC_SETTINGS_KEY = ['settings', 'public'];

/** [{ key, value, isPublic }] */
export async function fetchSettings() {
  const { data } = await api.get('/admin/settings');
  return data.data;
}

/** { key: value } for the settings flagged public. */
export async function fetchPublicSettings() {
  const { data } = await api.get('/settings/public');
  return data.data;
}

// The API accepts at most 100 entries per request.
const CHUNK_SIZE = 100;

/** Saves entries in chunks and resolves with the full, fresh settings list. */
export async function saveSettingEntries(entries) {
  let list = null;

  for (let start = 0; start < entries.length; start += CHUNK_SIZE) {
    const { data } = await api.put('/admin/settings', { entries: entries.slice(start, start + CHUNK_SIZE) });
    list = data.data;
  }

  return list;
}

/** Uploads one image. Resolves with { file, width, height, urls }. */
export async function uploadSettingImage(file) {
  const form = new FormData();
  form.append('files', file);

  const { data } = await api.post('/admin/settings/images', form, { timeout: 60_000 });
  return data.data;
}

export const deleteSettingImage = (file) => api.delete('/admin/settings/images', { data: { file } });