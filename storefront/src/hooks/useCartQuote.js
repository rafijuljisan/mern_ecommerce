import { useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { quoteCart } from '@/api/checkout';

export const CART_QUOTE_KEY = ['cart', 'quote'];

function useDebounced(value, delay) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}

/**
 * Live server pricing for the browser cart (POST /api/cart/quote). Quantity clicks and typing are
 * debounced; the previous quote stays on screen while the next one loads.
 * `isCurrent` is true when the quote matches exactly what the customer sees right now.
 */
export default function useCartQuote({ lines, zoneId = null, weightKg = 1, couponCode = '', enabled = true }) {
  const key = useMemo(
    () =>
      JSON.stringify({
        items: lines.map(({ productId, variantId, quantity }) => ({ productId, variantId: variantId ?? null, quantity })),
        zoneId: zoneId || null,
        weightKg,
        couponCode,
      }),
    [lines, zoneId, weightKg, couponCode]
  );

  const settledKey = useDebounced(key, 300);

  const query = useQuery({
    queryKey: [...CART_QUOTE_KEY, settledKey],
    queryFn: () => quoteCart(JSON.parse(settledKey)),
    enabled: enabled && lines.length > 0,
    staleTime: 15_000,
    placeholderData: keepPreviousData,
    retry: 1,
  });

  return {
    data: lines.length ? query.data : undefined,
    isLoading: query.isLoading,
    isFetching: query.isFetching || key !== settledKey,
    isError: query.isError,
    isCurrent: Boolean(query.data) && !query.isPlaceholderData && key === settledKey,
    refetch: query.refetch,
  };
}
