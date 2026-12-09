import { api } from '@/lib/api';

export const INCOMPLETE_KEY = ['admin', 'incomplete-orders'];
export const INCOMPLETE_LIST_KEY = [...INCOMPLETE_KEY, 'list'];

/** Resolves { items, meta: { page, limit, total, totalPages } }. Params set to undefined are not sent. */
export async function fetchIncompleteOrders(params) {
  const { data } = await api.get('/admin/incomplete-orders', { params });
  return { items: data.data, meta: data.meta };
}

/** Resolves the updated lead. */
export async function updateCallStatus(id, status) {
  const { data } = await api.patch(`/admin/incomplete-orders/${id}/call-status`, { status });
  return data.data;
}

export const abandonIncompleteOrder = (id) => api.post(`/admin/incomplete-orders/${id}/abandon`);

export const deleteIncompleteOrder = (id) => api.delete(`/admin/incomplete-orders/${id}`);

/** Downloads the (filtered) list as a CSV file. The request carries the login token, so a plain link cannot be used. */
export async function downloadIncompleteCsv(params) {
  const response = await api.get('/admin/incomplete-orders/export', {
    params,
    responseType: 'blob',
    timeout: 60_000,
  });

  const url = URL.createObjectURL(response.data);
  const link = document.createElement('a');
  link.href = url;
  link.download = `incomplete-orders-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}