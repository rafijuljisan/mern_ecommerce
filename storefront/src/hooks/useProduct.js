import { useQuery } from '@tanstack/react-query';
import { fetchProduct, productKey } from '@/api/catalog';

/** One product page payload by slug. A 404 is final (no retry). */
export default function useProduct(slug) {
  return useQuery({
    queryKey: productKey(slug),
    queryFn: () => fetchProduct(slug),
    staleTime: 60_000,
    retry: (failures, error) => error?.response?.status !== 404 && failures < 1,
  });
}
