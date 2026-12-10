import { api } from '@/lib/api';

export const CUSTOMERS_KEY = ['admin', 'customers'];
export const CUSTOMER_STATS_KEY = [...CUSTOMERS_KEY, 'stats'];
export const customerKey = (id) => [...CUSTOMERS_KEY, 'detail', id];

/** Resolves { items, meta }. */
export async function fetchCustomers(params) {
  const { data } = await api.get('/admin/customers', { params });
  return { items: data.data, meta: data.meta };
}

export async function fetchCustomerStats() {
  const { data } = await api.get('/admin/customers/stats');
  return data.data;
}

export async function fetchCustomer(id) {
  const { data } = await api.get(`/admin/customers/${id}`);
  return data.data;
}

/** Resolves { items, meta } of order rows (same shape as the orders list). */
export async function fetchCustomerOrders(id, params) {
  const { data } = await api.get(`/admin/customers/${id}/orders`, { params });
  return { items: data.data, meta: data.meta };
}

export async function updateCustomer(id, payload) {
  const { data } = await api.put(`/admin/customers/${id}`, payload);
  return data.data;
}

export async function deleteCustomer(id) {
  const { data } = await api.delete(`/admin/customers/${id}`);
  return data;
}

export async function createCustomerAddress(id, payload) {
  const { data } = await api.post(`/admin/customers/${id}/addresses`, payload);
  return data.data;
}

export async function updateCustomerAddress(id, addressId, payload) {
  const { data } = await api.put(`/admin/customers/${id}/addresses/${addressId}`, payload);
  return data.data;
}

export async function setDefaultCustomerAddress(id, addressId) {
  const { data } = await api.post(`/admin/customers/${id}/addresses/${addressId}/default`);
  return data.data;
}

export async function deleteCustomerAddress(id, addressId) {
  const { data } = await api.delete(`/admin/customers/${id}/addresses/${addressId}`);
  return data;
}