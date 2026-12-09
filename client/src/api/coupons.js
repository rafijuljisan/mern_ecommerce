import { api } from '@/lib/api';

export const COUPONS_KEY = ['admin', 'coupons'];

/** Resolves { items, meta: { page, limit, total, totalPages } }. Params set to undefined are not sent. */
export async function fetchCoupons(params) {
  const { data } = await api.get('/admin/coupons', { params });
  return { items: data.data, meta: data.meta };
}

export async function createCoupon(payload) {
  const { data } = await api.post('/admin/coupons', payload);
  return data.data;
}

export async function updateCoupon(id, payload) {
  const { data } = await api.put(`/admin/coupons/${id}`, payload);
  return data.data;
}

export const deleteCoupon = (id) => api.delete(`/admin/coupons/${id}`);