import { api } from '@/lib/api';

export const ACTIVITY_KEY = ['admin', 'activity'];

/** Resolves { items, meta: { page, limit, total, totalPages } }. */
export async function fetchActivity(params) {
  const { data } = await api.get('/admin/activity-logs', { params });
  return { items: data.data, meta: data.meta };
}

/** { logNames: string[], causers: [{ id, name, email }] } */
export async function fetchActivityFilters() {
  const { data } = await api.get('/admin/activity-logs/filters');
  return data.data;
}