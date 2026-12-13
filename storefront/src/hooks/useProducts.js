import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchProducts } from '@/api/catalog';

/** Public product list as a query. Resolves { items, meta }. Same params as fetchProducts. */
export default function useProducts(params, options = {}) {
  return useQuery({
    queryKey: ['products', params],
    queryFn: () => fetchProducts(params),
    staleTime: 60_000,
    placeholderData: keepPreviousData,
    ...options,
  });
}