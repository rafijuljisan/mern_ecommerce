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