import { api } from '@/lib/api';

export const MIN_SEARCH_LENGTH = 2;

/** Returns { query, results: { orders?, products?, customers?, categories?, coupons?, staff? } }. */
export async function fetchGlobalSearch(q, signal) {
  const { data } = await api.get('/admin/search', { params: { q }, signal });
  return data.data;
}