import { api } from '@/lib/api';

export const FORM_OPTIONS_KEY = ['admin', 'orders', 'form-options'];
export const productSearchKey = (term) => ['admin', 'orders', 'form-products', term];
export const reorderKey = (id) => ['admin', 'orders', 'reorder-draft', id];

/** { zones, defaultZoneId, paymentMethods: [{ key, label }], trafficSources: [{ value, label }] } */
export async function fetchFormOptions() {
  const { data } = await api.get('/admin/orders/form-options');
  return data.data;
}

/** [{ id, name, price, isFreeShipping, image }] (max 30) */
export async function searchFormProducts(term) {
  const { data } = await api.get('/admin/orders/form-products', { params: { q: term || undefined } });
  return data.data;
}

/** items: [{ productId, price, quantity }]. Resolves the shipping cost. */
export async function quoteShipping({ zoneId, items }) {
  const { data } = await api.post('/admin/orders/shipping-quote', { zoneId, items });
  return data.data.shippingCost;
}

/** Resolves { draft, warnings }. */
export async function fetchReorderDraft(id) {
  const { data } = await api.get(`/admin/orders/${id}/reorder-draft`);
  return data.data;
}

/** Resolves { order, message, warnings }. */
export async function createOrder(payload) {
  const { data } = await api.post('/admin/orders', payload);
  return { order: data.data, message: data.meta?.message, warnings: data.meta?.warnings ?? [] };
}

/** Converts an incomplete order into a real order. Same payload as createOrder. */
export async function confirmIncompleteOrder(id, payload) {
  const { data } = await api.post(`/admin/incomplete-orders/${id}/confirm`, payload);
  return { order: data.data, message: data.meta?.message, warnings: data.meta?.warnings ?? [] };
}