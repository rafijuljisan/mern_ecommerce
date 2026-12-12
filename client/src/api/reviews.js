import { api } from '@/lib/api';

export const REVIEWS_KEY = ['admin', 'reviews'];
export const REVIEW_LIST_KEY = [...REVIEWS_KEY, 'list'];
export const REVIEW_SUMMARY_KEY = [...REVIEWS_KEY, 'summary'];

/** Resolves { items, meta: { page, limit, total, totalPages, counts: { all, pending, approved, averageRating } } }. */
export async function fetchReviews(params) {
  const { data } = await api.get('/admin/reviews', { params });
  return { items: data.data, meta: data.meta };
}

/** { all, pending, approved, averageRating } */
export async function fetchReviewSummary() {
  const { data } = await api.get('/admin/reviews/summary');
  return data.data;
}

export async function createReview(payload) {
  const { data } = await api.post('/admin/reviews', payload);
  return data.data;
}

export async function updateReview(id, payload) {
  const { data } = await api.put(`/admin/reviews/${id}`, payload);
  return data.data;
}

export async function approveReview(id) {
  const { data } = await api.post(`/admin/reviews/${id}/approve`);
  return data.data;
}

export async function rejectReview(id) {
  const { data } = await api.post(`/admin/reviews/${id}/reject`);
  return data.data;
}

export const deleteReview = (id) => api.delete(`/admin/reviews/${id}`);

/** { action: approve | reject | delete, ids } => { affected } */
export async function bulkReviews(payload) {
  const { data } = await api.post('/admin/reviews/bulk', payload);
  return data.data;
}

/** folder: 'reviews' (photos) | 'avatars' (reviewer picture). Resolves { file, urls }. */
export async function uploadReviewImage(file, folder = 'reviews') {
  const form = new FormData();
  form.append('files', file);
  const { data } = await api.post('/admin/uploads/images', form, { params: { folder } });
  return data.data;
}

/** Removes an image that was uploaded but never saved with a review. */
export const deleteUploadedImage = (file) => api.delete('/admin/uploads/images', { data: { file } });
