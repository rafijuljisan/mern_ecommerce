import { useCallback, useMemo, useState } from 'react';

/**
 * Everything the buy box needs about the visitor's choice: selected variant, quantity, the price to show,
 * stock and the "choose an option" validation. Variants are single-attribute (Size M, Colour Red…): one is selected.
 */
export default function useProductSelection(product) {
  const variants = product.variants ?? [];
  const [variantId, setVariantId] = useState(variants.length === 1 ? variants[0].id : null);
  const [qty, setQtyState] = useState(1);
  const [error, setError] = useState('');

  const variant = variants.find((item) => item.id === variantId) ?? null;
  const needsChoice = variants.length > 0 && !variant;

  const stockLeft = variant ? variant.stockQuantity : variants.length ? null : product.stockQuantity;
  const inStock = variant ? variant.inStock : variants.length ? variants.some((item) => item.inStock) : product.inStock;
  const maxQty = stockLeft !== null && stockLeft !== undefined ? Math.max(1, stockLeft) : 99;

  const priceInfo = useMemo(() => {
    if (variant) return { price: variant.price, compare: null, range: null };
    if (variants.length) {
      const prices = variants.filter((item) => item.inStock).map((item) => item.price);
      const pool = prices.length ? prices : variants.map((item) => item.price);
      const low = Math.min(...pool);
      const high = Math.max(...pool);
      if (low !== high) return { price: low, compare: null, range: [low, high] };
    }
    return { price: product.price, compare: product.comparePrice, range: null };
  }, [variant, variants, product.price, product.comparePrice]);

  const setQty = useCallback((value) => setQtyState(Math.min(maxQty, Math.max(1, Math.trunc(Number(value)) || 1))), [maxQty]);

  const selectVariant = useCallback(
    (id) => {
      setVariantId(id);
      setError('');
      const next = variants.find((item) => item.id === id);
      if (next?.stockQuantity != null) setQtyState((current) => Math.min(current, Math.max(1, next.stockQuantity)));
    },
    [variants]
  );

  /** True when the choice is complete and in stock; otherwise sets the message to show. */
  const validate = useCallback(() => {
    if (needsChoice) {
      setError('Please choose an option first.');
      return false;
    }
    if (!inStock) {
      setError('This item is out of stock.');
      return false;
    }
    setError('');
    return true;
  }, [needsChoice, inStock]);

  return { variants, variant, variantId, selectVariant, qty, setQty, maxQty, stockLeft, inStock, needsChoice, priceInfo, error, validate };
}