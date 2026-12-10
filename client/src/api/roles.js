import { api } from '@/lib/api';

export const ROLES_KEY = ['admin', 'roles'];
export const PERMISSION_CATALOG_KEY = ['admin', 'permission-catalog'];

export async function fetchRoles() {
  const { data } = await api.get('/admin/roles');
  return data.data;
}

/** [{ module, finance, permissions: [{ name, action }] }] */
export async function fetchPermissionCatalog() {
  const { data } = await api.get('/admin/roles/permissions');
  return data.data;
}

/** One role with its assigned users. */
export async function fetchRole(id) {
  const { data } = await api.get(`/admin/roles/${id}`);
  return data.data;
}

export async function createRole(payload) {
  const { data } = await api.post('/admin/roles', payload);
  return data.data;
}

export async function updateRole(id, payload) {
  const { data } = await api.put(`/admin/roles/${id}`, payload);
  return data.data;
}

export const deleteRole = (id) => api.delete(`/admin/roles/${id}`);