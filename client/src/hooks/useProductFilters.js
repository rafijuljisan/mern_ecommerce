import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PAGE_SIZES } from '@/config/orders';

export const PRODUCT_FILTER_KEYS = ['search', 'status', 'category', 'stock', 'isActive', 'isFeatured'];
const SORT_KEYS = ['createdAt', 'name', 'basePrice', 'stockQuantity', 'sortOrder'];

/** Product list filters, sorting and paging, all stored in the URL query string. */
export function useProductFilters() {
  const [params, setParams] = useSearchParams();

  const filters = useMemo(() => {
    const found = {};
    for (const key of PRODUCT_FILTER_KEYS) {
      const value = params.get(key);
      if (value) found[key] = value;
    }
    return found;
  }, [params]);

  const page = Math.max(1, parseInt(params.get('page'), 10) || 1);
  const requestedLimit = Number(params.get('limit'));
  const limit = PAGE_SIZES.includes(requestedLimit) ? requestedLimit : PAGE_SIZES[0];
  const sortKey = SORT_KEYS.includes(params.get('sort')) ? params.get('sort') : 'createdAt';
  const order = params.get('order') === 'asc' ? 'asc' : 'desc';

  const patch = useCallback(
    (changes, { keepPage = false } = {}) => {
      setParams(
        (previous) => {
          const next = new URLSearchParams(previous);

          for (const [key, value] of Object.entries(changes)) {
            if (value === undefined || value === null || value === '' || value === false) next.delete(key);
            else next.set(key, String(value));
          }

          if (!keepPage) next.delete('page');
          return next;
        },
        { replace: true }
      );
    },
    [setParams]
  );

  const clear = useCallback(() => patch(Object.fromEntries(PRODUCT_FILTER_KEYS.map((key) => [key, '']))), [patch]);

  const toggleSort = useCallback(
    (key) => patch({ sort: key, order: sortKey === key && order === 'desc' ? 'asc' : sortKey === key ? 'desc' : key === 'name' ? 'asc' : 'desc' }),
    [patch, sortKey, order]
  );

  const apiParams = useMemo(() => ({ ...filters, page, limit, sort: sortKey, order }), [filters, page, limit, sortKey, order]);

  return { filters, page, limit, sortKey, order, patch, clear, toggleSort, apiParams };
}