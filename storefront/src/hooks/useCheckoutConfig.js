import { useQuery } from '@tanstack/react-query';
import { CHECKOUT_CONFIG_KEY, fetchCheckoutConfig } from '@/api/checkout';

/** { fields, zones, defaultZoneId, paymentMethods, termsRequired }. Field rules come from Admin > Settings. */
export default function useCheckoutConfig(enabled = true) {
  return useQuery({
    queryKey: CHECKOUT_CONFIG_KEY,
    queryFn: fetchCheckoutConfig,
    enabled,
    staleTime: 60_000,
    retry: 1,
  });
}
