import { useCallback, useEffect, useRef, useState } from 'react';
import useCart from '@/hooks/useCart';
import useQuickCheckout from '@/hooks/useQuickCheckout';

/**
 * Add to cart / Buy now for the product page.
 * `onInvalid(kind)` runs when the click is refused ("variant" | "stock") so the page can scroll to the problem.
 * Buy now adds the line and opens the quick-checkout drawer on the delivery form (works with full checkout on or off).
 */
export default function usePurchase(product, selection, { onInvalid } = {}) {
  const { add } = useCart();
  const { openQuick } = useQuickCheckout();

  const [error, setError] = useState({ kind: '', message: '' });
  const [added, setAdded] = useState(false);
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const clearError = useCallback(() => setError({ kind: '', message: '' }), []);

  const buildLine = () => {
    const refuse = (kind, message) => {
      setError({ kind, message });
      onInvalid?.(kind);
      return null;
    };

    if (selection.isOut) return refuse('stock', 'This product is currently out of stock.');
    if (selection.hasVariants && !selection.selected) {
      return refuse('variant', `Please select a ${selection.variants[0].attributeName.toLowerCase()}`);
    }

    clearError();
    const { selected } = selection;
    return {
      productId: product.id,
      variantId: selected?.id ?? null,
      quantity: selection.quantity,
      name: product.name,
      slug: product.slug,
      image: selected?.image?.thumb ?? product.image?.thumb ?? null,
      variantLabel: selected ? `${selected.attributeName}: ${selected.attributeValue}` : null,
      price: selection.unitPrice,
    };
  };

  const addToCart = () => {
    const line = buildLine();
    if (!line) return;

    add(line);
    setAdded(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAdded(false), 2400);
  };

  const buyNow = () => {
    const line = buildLine();
    if (!line) return;

    add(line);
    openQuick('form');
  };

  return { addToCart, buyNow, added, error: error.message, errorKind: error.kind, clearError };
}
