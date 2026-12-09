import { api } from '@/lib/api';

export const ZONES_KEY = ['admin', 'shipping-zones'];

// A store has a handful of zones, so the page loads them in one request (the API maximum is 100).
export const ZONES_LIMIT = 100;

/** Resolves { items, meta }. Sorted by sort order, then name. */
export async function fetchZones() {
  const { data } = await api.get('/admin/shipping-zones', { params: { limit: ZONES_LIMIT } });
  return { items: data.data, meta: data.meta };
}

export async function createZone(payload) {
  const { data } = await api.post('/admin/shipping-zones', payload);
  return data.data;
}

export async function updateZone(id, payload) {
  const { data } = await api.put(`/admin/shipping-zones/${id}`, payload);
  return data.data;
}

export const deleteZone = (id) => api.delete(`/admin/shipping-zones/${id}`);