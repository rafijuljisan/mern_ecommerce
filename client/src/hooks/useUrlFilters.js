import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PAGE_SIZES } from '@/config/orders';

/**
 * Filters, page and page size of a list page, kept in the URL query string.
 * `keys` must be a stable array (a constant defined outside the component).
 */
export function useUrlFilters(keys) {
  const [params, setParams] = useSearchParams();

  const filters = useMemo(() => {
    const found = {};
    for (const key of keys) {
      const value = params.get(key);
      if (value) found[key] = value;
    }
    return found;
  }, [params, keys]);

  const page = Math.max(1, parseInt(params.get('page'), 10) || 1);
  const requestedLimit = Number(params.get('limit'));
  const limit = PAGE_SIZES.includes(requestedLimit) ? requestedLimit : PAGE_SIZES[0];

  /** Merges changes into the URL. Empty / false values remove the key. Resets to page 1 unless told otherwise. */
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

  const clear = useCallback(() => patch(Object.fromEntries(keys.map((key) => [key, '']))), [patch, keys]);

  const apiParams = useMemo(() => ({ ...filters, page, limit }), [filters, page, limit]);

  return { filters, page, limit, patch, clear, apiParams };
}