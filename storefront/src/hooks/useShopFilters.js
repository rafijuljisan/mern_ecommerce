import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

export const SORT_OPTIONS = [
  { value: 'featured', label: 'Recommended' },
  { value: 'newest', label: 'Newest first' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'top_rated', label: 'Top rated' },
  { value: 'name', label: 'Name: A to Z' },
];

const FILTER_KEYS = ['min', 'max', 'stock', 'sale', 'featured', 'rating'];
const price = (value) => (value !== null && value !== '' && Number(value) >= 0 ? String(Number(value)) : '');

/**
 * Shop filters live in the URL (?q=&sort=&min=&max=&stock=1&sale=1&featured=1&rating=4&page=2),
 * so every filtered view can be shared, bookmarked and used with the back button.
 */
export default function useShopFilters({ sortOptions = SORT_OPTIONS, defaultSort = 'featured' } = {}) {
  const [params, setParams] = useSearchParams();

  const filters = useMemo(() => {
    const sort = params.get('sort');
    const rating = params.get('rating');
    return {
      q: (params.get('q') ?? '').trim().slice(0, 100),
      sort: sortOptions.some((option) => option.value === sort) ? sort : defaultSort,
      min: price(params.get('min')),
      max: price(params.get('max')),
      stock: params.get('stock') === '1',
      sale: params.get('sale') === '1',
      featured: params.get('featured') === '1',
      rating: rating === '3' || rating === '4' ? rating : '',
      page: Math.max(1, parseInt(params.get('page') ?? '1', 10) || 1),
    };
  }, [params, sortOptions, defaultSort]);

  /** Changes filters and returns to page 1 (unless `page` itself is being set). */
  const update = useCallback(
    (patch) => {
      const pageChange = 'page' in patch;
      setParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          Object.entries({ ...(pageChange ? {} : { page: 1 }), ...patch }).forEach(([key, value]) => {
            const empty = value === '' || value === false || value == null || (key === 'sort' && value === defaultSort) || (key === 'page' && value === 1);
            if (empty) next.delete(key);
            else next.set(key, value === true ? '1' : String(value));
          });
          return next;
        },
        { replace: !pageChange }
      );
    },
    [setParams, defaultSort]
  );

  const clear = useCallback(
    ({ keepQuery = false } = {}) => {
      setParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          [...FILTER_KEYS, 'page', ...(keepQuery ? [] : ['q'])].forEach((key) => next.delete(key));
          return next;
        },
        { replace: true }
      );
    },
    [setParams]
  );

  const activeCount = useMemo(
    () =>
      (filters.min || filters.max ? 1 : 0) +
      [filters.stock, filters.sale, filters.featured, Boolean(filters.rating)].filter(Boolean).length,
    [filters]
  );

  /** Query parameters for GET /api/products. */
  const apiParams = useMemo(
    () => ({
      ...(filters.q && { search: filters.q }),
      sort: filters.sort,
      ...(filters.min !== '' && { minPrice: filters.min }),
      ...(filters.max !== '' && { maxPrice: filters.max }),
      ...(filters.stock && { inStock: true }),
      ...(filters.sale && { onSale: true }),
      ...(filters.featured && { featured: true }),
      ...(filters.rating && { minRating: filters.rating }),
      page: filters.page,
    }),
    [filters]
  );

  return { filters, update, clear, activeCount, apiParams };
}