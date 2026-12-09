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