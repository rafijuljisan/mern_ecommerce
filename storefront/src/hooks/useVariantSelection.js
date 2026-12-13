import { useCallback, useMemo, useState } from 'react';
import { MAX_LINE_QTY } from '@/lib/cart';

const LOW_STOCK = 5;

/**
 * Everything the buy box needs: which variant is chosen, the quantity, the gallery image,
 * and the price / stock that follow from them. Prices come from the server (variant.price is
 * exactly what checkout charges), so nothing is calculated here except ranges and totals.
 * Mount it with key={product.id} so a different product starts from a clean state.
 */
export default function useVariantSelection(product) {
  const variants = useMemo(() => product.variants ?? [], [product.variants]);
  const images = product.images ?? [];
  const hasVariants = variants.length > 0;

  const [selectedId, setSelectedId] = useState(() => (variants.length === 1 && variants[0].inStock ? variants[0].id : null));
  const [quantity, setQuantityState] = useState(1);
  const [imageIndex, setImageIndex] = useState(0);

  const selected = useMemo(() => variants.find((variant) => variant.id === selectedId) ?? null, [variants, selectedId]);

  // Variants are grouped by attribute name for display only; exactly one variant is chosen overall.
  const groups = useMemo(() => {
    const map = new Map();
    variants.forEach((variant) => map.set(variant.attributeName, [...(map.get(variant.attributeName) ?? []), variant]));
    return [...map].map(([name, items]) => ({ name, items }));
  }, [variants]);

  const select = useCallback(
    (id) => {
      setSelectedId(id);
      const large = variants.find((variant) => variant.id === id)?.image?.large;
      if (!large) return;
      const index = images.findIndex((image) => image.urls?.large === large);
      if (index >= 0) setImageIndex(index);
    },
    [variants, images]
  );

  const setQuantity = useCallback((value) => {
    setQuantityState(Math.min(MAX_LINE_QTY, Math.max(1, Math.trunc(Number(value)) || 1)));
  }, []);

  const range = useMemo(() => {
    if (!hasVariants || selected) return null;
    const prices = variants.map((variant) => variant.price);
    return { min: Math.min(...prices), max: Math.max(...prices) };
  }, [hasVariants, selected, variants]);

  const showRange = Boolean(range && range.max > range.min);
  const unitPrice = selected ? selected.price : range ? range.min : product.price;

  // A struck-through "was" price only makes sense when every variant shares it: simple products,
  // or a live flash sale (the flash price replaces every variant price).
  const comparePrice = !hasVariants || product.flashActive ? product.comparePrice : null;

  const stockLeft = selected ? selected.stockQuantity : !hasVariants ? product.stockQuantity : null;
  const isOut = !product.inStock || (selected ? !selected.inStock : false);

  return {
    variants,
    groups,
    hasVariants,
    selected,
    selectedId,
    select,
    quantity,
    setQuantity,
    imageIndex,
    setImageIndex,
    range,
    showRange,
    unitPrice,
    comparePrice,
    discountPercent: comparePrice ? product.discountPercent : 0,
    lineTotal: unitPrice * quantity,
    stockLeft,
    lowStock: stockLeft != null && stockLeft > 0 && stockLeft <= LOW_STOCK,
    isOut,
  };
}
