import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PAGE_SIZES } from '@/config/orders';

/** Every filter the orders list understands. They all live in the URL query string. */
export const FILTER_KEYS = [
  'search',
  'status',
  'flagged',
  'method',
  'courier',
  'channel',
  'orderLimit',
  'dateStart',
  'dateEnd',
  'confirmedBy',
  'confirmedFrom',
  'confirmedTo',
];

const SORT_KEYS = ['createdAt', 'total', 'status'];

export function useOrderFilters() {
  const [params, setParams] = useSearchParams();

  const filters = useMemo(() => {
    const found = {};
    for (const key of FILTER_KEYS) {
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

  const clear = useCallback(() => patch(Object.fromEntries(FILTER_KEYS.map((key) => [key, '']))), [patch]);

  const apiParams = useMemo(
    () => ({ ...filters, page, limit, sort: sortKey, order }),
    [filters, page, limit, sortKey, order]
  );

  return { filters, page, limit, sortKey, order, patch, clear, apiParams };
}