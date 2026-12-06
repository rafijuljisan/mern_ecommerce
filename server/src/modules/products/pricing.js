import { round2 } from '../../utils/money.js';

/**
 * Flash sale is live only when enabled AND both a start and an end time are set
 * and now is strictly between them (Laravel: isActiveFlashSale()).
 */
export function isFlashActive(product, now = new Date()) {
  const flash = product.flash;
  if (!flash?.enabled || !flash.startsAt || !flash.endsAt) return false;
  return new Date(flash.startsAt) < now && new Date(flash.endsAt) > now;
}

const hasFlashPrice = (product, now) => isFlashActive(product, now) && Boolean(product.flash.price);

/** Product price: live flash price, else discount price, else base price (Laravel: effective_price). */
export function effectivePrice(product, now = new Date()) {
  if (hasFlashPrice(product, now)) return product.flash.price;
  return product.discountPrice ?? product.basePrice;
}

/**
 * Variant price (Laravel: ProductVariant::effective_price): an explicit override wins
 * outright, otherwise the product's effective price plus the variant's adjustment.
 */
export function variantPrice(product, variant, now = new Date()) {
  if (variant.priceOverride != null) return variant.priceOverride;
  return round2(effectivePrice(product, now) + (variant.priceAdjustment || 0));
}

/**
 * The unit price the cart actually charges (Laravel: CartService::add()).
 * A live flash price beats EVERYTHING, including a variant's price override.
 */
export function cartUnitPrice(product, variant = null, now = new Date()) {
  let price;
  if (hasFlashPrice(product, now)) price = product.flash.price;
  else if (variant) price = variantPrice(product, variant, now);
  else price = product.discountPrice ?? product.basePrice;
  return Math.max(0, round2(price));
}

export function isInStock(product) {
  if (!product.trackStock) return true;
  const variants = product.variants ?? [];
  if (variants.length) return variants.some((v) => !v.trackStock || v.stockQuantity > 0);
  return product.stockQuantity > 0;
}

/** 'untracked' | 'in_stock' | 'low' | 'out' — for the admin stock pill. */
export function stockState(product) {
  if (!product.trackStock) return 'untracked';
  if (!isInStock(product)) return 'out';
  return product.stockQuantity <= (product.lowStockThreshold ?? 0) ? 'low' : 'in_stock';
}
