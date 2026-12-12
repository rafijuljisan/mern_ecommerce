import { api } from '@/lib/api';

export const STOCK_INCIDENTS_KEY = ['admin', 'stock-incidents'];

/** Resolves { items, meta: { page, limit, total, totalPages, stats: { lostUnits, sampleUnits, claimsOutstanding } } }. */
export async function fetchIncidents(params) {
  const { data } = await api.get('/admin/stock-incidents', { params });
  return { items: data.data, meta: data.meta };
}

/** Resolves [{ key, label, kind: 'order' | 'stock', claimable }]. */
export async function fetchIncidentTypes() {
  const { data } = await api.get('/admin/stock-incidents/options');
  return data.data.types;
}

/** Resolves { order: { id, orderNumber, ... }, lines: [{ itemId, name, ordered, reported, pending }] }. Rejects with a readable message. */
export async function lookupIncidentOrder(term) {
  const { data } = await api.get('/admin/stock-incidents/order-lookup', { params: { q: term } });
  return data.data;
}

/** Resolves [{ id, name, trackStock, stockQuantity, variants: [{ id, name, sku, trackStock, stockQuantity }] }]. */
export async function searchIncidentProducts(term) {
  const { data } = await api.get('/admin/stock-incidents/product-search', { params: { q: term } });
  return data.data;
}

/** Resolves { incidents, duplicate }. */
export async function recordIncident(payload) {
  const { data } = await api.post('/admin/stock-incidents', payload);
  return data.data;
}

export async function fileIncidentClaim(id, amount) {
  const { data } = await api.post(`/admin/stock-incidents/${id}/claim`, { amount });
  return data.data;
}

export async function recordClaimPayment(id, payload) {
  const { data } = await api.post(`/admin/stock-incidents/${id}/claim/payments`, payload);
  return data.data;
}

export async function rejectIncidentClaim(id) {
  const { data } = await api.post(`/admin/stock-incidents/${id}/claim/reject`);
  return data.data;
}

export async function reverseIncident(id, reason) {
  const { data } = await api.post(`/admin/stock-incidents/${id}/reverse`, { reason });
  return data.data;
}