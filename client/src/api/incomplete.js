import { api } from '@/lib/api';
import { blobRequest, saveBlob } from '@/api/orderBulk';

export const INCOMPLETE_KEY = ['admin', 'incomplete'];
export const incompleteOneKey = (id) => [...INCOMPLETE_KEY, 'one', id];
export const CALL_STATUSES_KEY = [...INCOMPLETE_KEY, 'call-statuses'];

/** Resolves { items, meta }. params: { page, limit, search, callStatus } */
export async function fetchIncomplete(params) {
  const { data } = await api.get('/admin/incomplete-orders', { params });
  return { items: data.data, meta: data.meta };
}

export async function fetchIncompleteOne(id) {
  const { data } = await api.get(`/admin/incomplete-orders/${id}`);
  return data.data;
}

/** [{ key, label, color, group, attempt }] */
export async function fetchCallStatuses() {
  const { data } = await api.get('/admin/incomplete-orders/call-statuses');
  return data.data;
}

export async function updateCallStatus(id, status) {
  const { data } = await api.patch(`/admin/incomplete-orders/${id}/call-status`, { status });
  return data.data;
}

export async function abandonLead(id) {
  const { data } = await api.post(`/admin/incomplete-orders/${id}/abandon`);
  return data.message;
}

export async function deleteLead(id) {
  const { data } = await api.delete(`/admin/incomplete-orders/${id}`);
  return data.message;
}

/** Downloads the (filtered) list as CSV. */
export async function exportIncomplete({ search, callStatus }) {
  const response = await blobRequest({ method: 'get', url: '/admin/incomplete-orders/export', params: { search, callStatus } });
  saveBlob(response.data, `incomplete-orders-${new Date().toISOString().slice(0, 10)}.csv`);
}