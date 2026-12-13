import { api } from '@/lib/api';

export const CATEGORY_TREE_KEY = ['categories', 'tree'];

/** Active categories as a nested tree: [{ id, name, slug, image, showOnMenu, children: [...] }]. */
export async function fetchCategoryTree() {
  const { data } = await api.get('/categories');
  return data.data ?? [];
}

/**
 * Public product list. Params: page, limit, search, category (slug), tag, featured, flash, inStock,
 * minPrice, maxPrice, sort (featured | newest | price_asc | price_desc | name).
 * Resolves { items, meta: { page, limit, total, totalPages } }.
 */
export async function fetchProducts(params) {
  const { data } = await api.get('/products', { params });
  return { items: data.data ?? [], meta: data.meta ?? {} };
}
/** Active banners, ordered by the admin. type: "slider" (home hero). Each has imageUrls / mobileImageUrls ({ thumb, medium, large }). */
export async function fetchBanners(type) {
  const { data } = await api.get('/banners', { params: type ? { type } : undefined });
  return data.data ?? [];
}

/** Latest approved 4 and 5 star reviews that have text, for the home page. */
export async function fetchFeaturedReviews(limit = 3) {
  const { data } = await api.get('/products/reviews/featured', { params: { limit } });
  return data.data ?? [];
}

/** Full product page payload: images, variants, attributes, FAQs, SEO and up to 8 related cards. Rejects with a 404 when missing. */
export async function fetchProduct(slug) {
  const { data } = await api.get(`/products/${encodeURIComponent(slug)}`);
  return data.data;
}

/** Approved reviews of a product. params: page, limit, rating (1-5), withPhotos, sort (newest | highest | lowest). meta.summary = { average, count, breakdown }. */
export async function fetchProductReviews(slug, params) {
  const { data } = await api.get(`/products/${encodeURIComponent(slug)}/reviews`, { params });
  return { items: data.data ?? [], meta: data.meta ?? {} };
}

/** Sends a review as multipart form data (photos in "files"). The review is shown after an admin approves it. */
export async function submitProductReview(slug, formData) {
  const { data } = await api.post(`/products/${encodeURIComponent(slug)}/reviews`, formData);
  return data;
}