import { api } from '@/lib/api';

export const STAFF_KEY = ['admin', 'staff'];

/** Resolves { items, meta }. Params set to undefined are not sent. */
export async function fetchStaff(params) {
  const { data } = await api.get('/admin/staff', { params });
  return { items: data.data, meta: data.meta };
}

/** Resolves { staff, created, link, emailSent, message }. */
export async function inviteStaff(payload) {
  const { data } = await api.post('/admin/staff', payload);
  return { ...data.data, message: data.message };
}

export async function updateStaffProfile(id, payload) {
  const { data } = await api.put(`/admin/staff/${id}/profile`, payload);
  return data.data;
}

export async function updateStaffRole(id, roleId) {
  const { data } = await api.put(`/admin/staff/${id}/role`, { roleId });
  return data.data;
}

export async function setStaffSuperAdmin(id, isAdmin) {
  const { data } = await api.put(`/admin/staff/${id}/super-admin`, { isAdmin });
  return data.data;
}

export async function revokeStaffAccess(id) {
  const { data } = await api.post(`/admin/staff/${id}/revoke`);
  return data;
}

/** Resolves { name, email, link: { url, expiresAt, purpose } | null, emailSent }. */
export async function createStaffPasswordLink(id) {
  const { data } = await api.post(`/admin/staff/${id}/password-link`);
  return data.data;
}

export async function deleteStaffAccount(id) {
  const { data } = await api.delete(`/admin/staff/${id}`);
  return data;
}

export async function uploadAvatar(file) {
  const body = new FormData();
  body.append('files', file);
  const { data } = await api.post('/admin/uploads/images', body, { params: { folder: 'avatars' } });
  return data.data; // { file, urls }
}

/** Deletes avatars uploaded in a modal but not kept by the saved record. Best effort. */
export function discardAvatarUploads(uploaded, keep = []) {
  for (const file of uploaded) {
    if (!keep.includes(file)) api.delete('/admin/uploads/images', { data: { file } }).catch(() => {});
  }
  uploaded.clear();
}