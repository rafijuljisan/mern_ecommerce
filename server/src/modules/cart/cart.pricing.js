import { round2 } from '../../utils/money.js';
import { imageUrls } from '../../services/imageService.js';
import { cartUnitPrice } from '../products/pricing.js';
import { calculateShippingCharge } from '../shipping/shipping.calc.js';

/** Same line key Laravel's CartService used: "productId_variantId" (0 when there is no variant). */
export const lineKey = (productId, variantId) => `${productId}_${variantId ?? 0}`;

/** Merges duplicate lines (same product + variant) and caps a line at 100 units. */
export function mergeLines(items = []) {
  const merged = new Map();
  for (const item of items) {
    const key = lineKey(item.productId, item.variantId);
    const existing = merged.get(key);
    if (existing) existing.quantity = Math.min(100, existing.quantity + item.quantity);
    else merged.set(key, { ...item, variantId: item.variantId ?? null });
  }
  return [...merged.values()];
}

const money = (n) => `৳${Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;

function primaryImage(product, variant) {
  const images = [...(product.images ?? [])].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  const file = variant?.imageFile || (images.find((i) => i.isPrimary) ?? images[0])?.file;
  return imageUrls(file)?.thumb ?? null;
}

/**
 * Prices every line from the CURRENT product data (pure function, no database access).
 * status: ok | unavailable | variant_required | variant_not_found | out_of_stock
 * Only "ok" lines count toward the totals.
 */
export function priceLines({ lines, products, blockOutOfStock = false, now = new Date() }) {
  return lines.map((line) => {
    const product = products.get(String(line.productId));
    const base = {
      key: lineKey(line.productId, line.variantId),
      productId: String(line.productId),
      variantId: line.variantId ? String(line.variantId) : null,
      name: product?.name ?? 'Unavailable product',
      variantName: null,
      slug: product?.slug ?? null,
      image: null,
      unitPrice: 0,
      quantity: line.quantity,
      lineTotal: 0,
      isFreeShipping: false,
      inStock: false,
      stockQuantity: null,
      priceChanged: null,
      messages: [],
    };

    if (!product || !product.isActive || product.status !== 'published') {
      return { ...base, status: 'unavailable', messages: ['This product is no longer available.'] };
    }

    const variants = product.variants ?? [];
    let variant = null;

    if (variants.length) {
      if (!line.variantId) {
        return { ...base, status: 'variant_required', messages: ['Please choose an option for this product.'] };
      }
      variant = variants.find((v) => String(v._id) === String(line.variantId)) ?? null;
      if (!variant) {
        return { ...base, status: 'variant_not_found', messages: ['This option is no longer available.'] };
      }
    } else if (line.variantId) {
      return { ...base, status: 'variant_not_found', messages: ['This option is no longer available.'] };
    }

    const unitPrice = cartUnitPrice(product, variant, now);
    const tracked = variant ? variant.trackStock : product.trackStock;
    const stock = variant ? variant.stockQuantity : product.stockQuantity;

    const messages = [];
    let status = 'ok';

    if (tracked && stock <= 0) {
      messages.push('Currently out of stock.');
      if (blockOutOfStock) status = 'out_of_stock';
    } else if (tracked && line.quantity > stock) {
      messages.push(`Only ${stock} left in stock.`);
      if (blockOutOfStock) status = 'out_of_stock';
    }

    let priceChanged = null;
    if (line.expectedPrice != null && Math.abs(line.expectedPrice - unitPrice) > 0.005) {
      priceChanged = { from: line.expectedPrice, to: unitPrice };
      messages.push(`Price changed from ${money(line.expectedPrice)} to ${money(unitPrice)}.`);
    }

    return {
      ...base,
      name: product.name,
      variantName: variant ? `${variant.attributeName}: ${variant.attributeValue}` : null,
      image: primaryImage(product, variant),
      unitPrice,
      lineTotal: round2(unitPrice * line.quantity),
      isFreeShipping: Boolean(product.isFreeShipping),
      inStock: !tracked || stock > 0,
      stockQuantity: tracked ? stock : null,
      priceChanged,
      messages,
      status,
    };
  });
}

export const subtotalOf = (lines) => round2(lines.filter((l) => l.status === 'ok').reduce((sum, l) => sum + l.lineTotal, 0));

/** Adds shipping, coupon and totals to priced lines (pure function). */
export function finalizeQuote({ lines, zone = null, weightKg = 1, coupon = null }) {
  const okLines = lines.filter((l) => l.status === 'ok');
  const subtotal = subtotalOf(lines);

  // "All or nothing": a single non-free item disqualifies the whole order.
  const forceFree = okLines.length > 0 && okLines.every((l) => l.isFreeShipping);

  let charge = 0;
  let reason = null;
  let amountToFree = null;

  if (zone) {
    charge = calculateShippingCharge(zone, subtotal, weightKg, forceFree);
    if (forceFree) reason = 'all_items_free';
    else if (zone.freeAbove != null && subtotal >= zone.freeAbove) reason = 'threshold';
    else if (zone.freeAbove != null) amountToFree = Math.max(0, round2(zone.freeAbove - subtotal));
  }

  const discount = coupon?.valid ? coupon.discount : 0;
  const total = Math.max(0, round2(subtotal - discount + charge));
  const issues = lines.filter((l) => l.status !== 'ok').length;

  return {
    lines,
    summary: {
      itemCount: okLines.reduce((sum, l) => sum + l.quantity, 0),
      subtotal,
      discount,
      shipping: charge,
      total,
    },
    shipping: {
      zone: zone ? { id: String(zone._id), name: zone.name } : null,
      charge,
      freeShipping: reason !== null,
      reason,
      weightKg,
      freeAbove: zone?.freeAbove ?? null,
      amountToFree,
    },
    coupon,
    issues,
    canCheckout: lines.length > 0 && issues === 0,
  };
}