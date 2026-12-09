import { api } from '@/lib/api';

export const PRODUCTS_KEY = ['admin', 'products'];
export const PRODUCT_LIST_KEY = [...PRODUCTS_KEY, 'list'];
export const productKey = (id) => [...PRODUCTS_KEY, 'detail', id];

/** Resolves { items, meta: { page, limit, total, totalPages } }. */
export async function fetchProducts(params) {
  const { data } = await api.get('/admin/products', { params });
  return { items: data.data, meta: data.meta };
}

export async function fetchProduct(id) {
  const { data } = await api.get(`/admin/products/${id}`);
  return data.data;
}

export async function createProduct(payload) {
  const { data } = await api.post('/admin/products', payload);
  return data.data;
}

export async function updateProduct(id, payload) {
  const { data } = await api.put(`/admin/products/${id}`, payload);
  return data.data;
}

export const deleteProduct = (id) => api.delete(`/admin/products/${id}`);

/** kind: 'active' | 'featured'. Resolves { id, isActive } or { id, isFeatured }. */
export async function toggleProduct(id, kind) {
  const { data } = await api.post(`/admin/products/${id}/toggle-${kind}`);
  return data.data;
}

/** { action: activate | deactivate | feature | unfeature | delete, ids } => { affected } */
export async function bulkProducts(payload) {
  const { data } = await api.post('/admin/products/bulk', payload);
  return data.data;
}

/** => { available: true } or { available: false, usedBy } */
export async function checkSku(payload) {
  const { data } = await api.post('/admin/products/check-sku', payload);
  return data.data;
}

/** folder: 'products' (gallery, OG image) or 'editor' (images inside the description). */
export async function uploadProductImage(file, folder = 'products') {
  const form = new FormData();
  form.append('files', file);

  const { data } = await api.post('/admin/products/images', form, { params: { folder }, timeout: 60_000 });
  return data.data; // { file, width, height, urls }
}