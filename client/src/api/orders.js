import { api } from '@/lib/api';

export const ORDERS_KEY = ['admin', 'orders'];
export const ORDER_LIST_KEY = [...ORDERS_KEY, 'list'];
export const ORDER_STATS_KEY = [...ORDERS_KEY, 'stats'];
export const orderKey = (id) => [...ORDERS_KEY, 'detail', id];

/** Resolves { items, meta: { page, limit, total, totalPages } }. */
export async function fetchOrders(params) {
  const { data } = await api.get('/admin/orders', { params });
  return { items: data.data, meta: data.meta };
}

/** { total, flagged, needsAttention, byStatus: { pending: n, ... } } */
export async function fetchOrderStats() {
  const { data } = await api.get('/admin/orders/stats');
  return data.data;
}

export async function fetchOrder(id) {
  const { data } = await api.get(`/admin/orders/${id}`);
  return data.data;
}

/** payload: { status, reason?, shipAfter?, note? }. Resolves the updated order. */
export async function changeOrderStatus(id, payload) {
  const { data } = await api.post(`/admin/orders/${id}/status`, payload);
  return data.data;
}

export async function addOrderNote(id, body) {
  const { data } = await api.post(`/admin/orders/${id}/notes`, { body });
  return data.data;
}

/** [{ userId, name, orders, value }]. from / to are YYYY-MM-DD (Dhaka days), both optional. */
export async function fetchConfirmations({ from, to }) {
  const { data } = await api.get('/admin/orders/confirmations', { params: { from: from || undefined, to: to || undefined } });
  return data.data;
}