import { api } from '@/lib/api';

export const BANNERS_KEY = ['admin', 'banners'];

// A store has a handful of banners, so the page loads them in one request (the API maximum is 100).
export const BANNERS_LIMIT = 100;

/** Resolves { items, meta }. Sorted by sort order, like the storefront. */
export async function fetchBanners() {
  const { data } = await api.get('/admin/banners', { params: { limit: BANNERS_LIMIT } });
  return { items: data.data, meta: data.meta };
}

export async function createBanner(payload) {
  const { data } = await api.post('/admin/banners', payload);
  return data.data;
}

export async function updateBanner(id, payload) {
  const { data } = await api.put(`/admin/banners/${id}`, payload);
  return data.data;
}

export const deleteBanner = (id) => api.delete(`/admin/banners/${id}`);

/** Uploads one image to the banners folder. Resolves with { file, width, height, urls }. */
export async function uploadBannerImage(file) {
  const form = new FormData();
  form.append('files', file);

  const { data } = await api.post('/admin/uploads/images', form, { params: { folder: 'banners' }, timeout: 60_000 });
  return data.data;
}

/** Removes an uploaded image that was never saved on a banner. */
export const deleteBannerImage = (file) => api.delete('/admin/uploads/images', { data: { file } });