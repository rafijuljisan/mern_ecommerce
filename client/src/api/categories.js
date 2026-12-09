import { api } from '@/lib/api';

export const CATEGORIES_KEY = ['admin', 'categories'];

/** All categories (flat list with parentId). */
export async function fetchCategories() {
  const { data } = await api.get('/admin/categories');
  return Array.isArray(data.data) ? data.data : data.data?.items ?? [];
}

/** Depth-first order with a depth number, ready for an indented dropdown. */
export function flattenCategories(rows) {
  const ids = new Set(rows.map((row) => row.id));
  const children = new Map();

  for (const row of rows) {
    const key = row.parentId && ids.has(row.parentId) ? row.parentId : 'root';
    if (!children.has(key)) children.set(key, []);
    children.get(key).push(row);
  }

  const result = [];
  const walk = (key, depth) => {
    for (const row of children.get(key) ?? []) {
      result.push({ id: row.id, name: row.name, depth, isActive: row.isActive });
      walk(row.id, depth + 1);
    }
  };

  walk('root', 0);
  return result;
}

export const categoryLabel = (category) =>
  `${'– '.repeat(category.depth)}${category.name}${category.isActive === false ? ' (inactive)' : ''}`;

/**
 * Depth-first rows for the categories table. Besides the category itself each row knows its
 * depth, its position among its siblings and the sibling ids (needed to save a new order).
 */
export function buildCategoryRows(rows) {
  const ids = new Set(rows.map((row) => row.id));
  const children = new Map();

  for (const row of rows) {
    const key = row.parentId && ids.has(row.parentId) ? row.parentId : 'root';
    if (!children.has(key)) children.set(key, []);
    children.get(key).push(row);
  }

  const result = [];
  const walk = (key, depth) => {
    const siblings = children.get(key) ?? [];
    const siblingIds = siblings.map((sibling) => sibling.id);

    siblings.forEach((row, index) => {
      result.push({
        ...row,
        depth,
        index,
        siblingCount: siblings.length,
        siblingIds,
        levelParentId: key === 'root' ? null : key,
        hasChildren: children.has(row.id),
      });
      walk(row.id, depth + 1);
    });
  };

  walk('root', 0);
  return result;
}

/** Ids of every category below `rootId` (children, grandchildren, ...). */
export function collectDescendantIds(rows, rootId) {
  const children = new Map();

  for (const row of rows) {
    if (!row.parentId) continue;
    if (!children.has(row.parentId)) children.set(row.parentId, []);
    children.get(row.parentId).push(row.id);
  }

  const found = [];
  const seen = new Set([rootId]);
  const queue = [rootId];

  while (queue.length) {
    for (const child of children.get(queue.shift()) ?? []) {
      if (seen.has(child)) continue;
      seen.add(child);
      found.push(child);
      queue.push(child);
    }
  }

  return found;
}

export async function createCategory(payload) {
  const { data } = await api.post('/admin/categories', payload);
  return data.data;
}

export async function updateCategory(id, payload) {
  const { data } = await api.put(`/admin/categories/${id}`, payload);
  return data.data;
}

export const deleteCategory = (id) => api.delete(`/admin/categories/${id}`);

/** `ids` is the new order of the categories under `parentId` (null = top level). */
export async function reorderCategories({ parentId, ids }) {
  const { data } = await api.put('/admin/categories/reorder', { parentId, ids });
  return data.data;
}

/** Uploads one image to the categories folder. Resolves with { file, width, height, urls }. */
export async function uploadCategoryImage(file) {
  const form = new FormData();
  form.append('files', file);

  const { data } = await api.post('/admin/uploads/images', form, { params: { folder: 'categories' }, timeout: 60_000 });
  return data.data;
}

/** Removes an uploaded image that was never saved on a category. */
export const deleteCategoryImage = (file) => api.delete('/admin/uploads/images', { data: { file } });