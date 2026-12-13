import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchProductReviews } from '@/api/catalog';

/** Approved reviews of a product. Params: page, limit, sort (newest | highest | lowest), rating, withPhotos. */
export default function useProductReviews(slug, params, options = {}) {
  return useQuery({
    queryKey: ['product-reviews', slug, params],
    queryFn: () => fetchProductReviews(slug, params),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
    ...options,
  });
}
