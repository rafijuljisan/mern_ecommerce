import { api } from '@/lib/api';

export const FAQ_LIBRARY_KEY = ['admin', 'faq-library'];

/** Resolves { items, meta: { page, limit, total, totalPages } }. Each item has `usageCount` (product rows copied from it). */
export async function fetchFaqLibrary(params) {
  const { data } = await api.get('/admin/faq-library', { params });
  return { items: data.data, meta: data.meta };
}

export async function createFaq(payload) {
  const { data } = await api.post('/admin/faq-library', payload);
  return data.data;
}

export async function updateFaq(id, payload) {
  const { data } = await api.put(`/admin/faq-library/${id}`, payload);
  return data.data;
}

/** Resolves { unlinked }: product FAQ rows that kept their text but lost the link. */
export async function deleteFaq(id) {
  const { data } = await api.delete(`/admin/faq-library/${id}`);
  return data.data;
}
