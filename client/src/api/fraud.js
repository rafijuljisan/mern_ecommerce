import { api } from '@/lib/api';

export const FRAUD_LISTS_KEY = ['admin', 'fraud-lists'];

/** Resolves { items, meta }. params: { page, limit, search, listType } */
export async function fetchFraudLists(params) {
  const { data } = await api.get('/admin/fraud-lists', { params });
  return { items: data.data, meta: data.meta };
}

/** payload: { type: 'phone' | 'address', value, listType: 'blacklist' | 'whitelist', reason } */
export async function saveFraudEntry(payload) {
  const { data } = await api.post('/admin/fraud-lists', payload);
  return data.message;
}

export async function deleteFraudEntry(id) {
  const { data } = await api.delete(`/admin/fraud-lists/${id}`);
  return data.message;
}