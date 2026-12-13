import { useCallback } from 'react';
import useToast from '@/hooks/useToast';

/**
 * Add to cart / Order now for one product selection ({ product, variant, qty }).
 * The cart and checkout API is connected in the cart step; this is the only file that changes then.
 */
export default function useBuyActions() {
  const toast = useToast();

  const addToCart = useCallback(() => toast.info('The cart opens in the next step of the storefront.'), [toast]);
  const buyNow = useCallback(() => toast.info('Checkout opens in the next step of the storefront.'), [toast]);

  return { addToCart, buyNow };
}