import { Product } from '../../models/Product.js';
import { ShippingZone } from '../../models/ShippingZone.js';
import { ApiError } from '../../utils/ApiError.js';
import { getBoolSetting } from '../../services/settingsService.js';
import { evaluateCoupon } from '../coupons/coupons.service.js';
import { finalizeQuote, mergeLines, priceLines, subtotalOf } from './cart.pricing.js';

/** The zone the customer picked, or (like Laravel's checkout) the first active zone when none was sent. */
async function resolveZone(zoneId) {
  if (zoneId) {
    const zone = await ShippingZone.findOne({ _id: zoneId, isActive: true }).lean();
    if (!zone) {
      throw new ApiError(422, 'Please choose a valid shipping zone', [{ field: 'zoneId', message: 'Shipping zone not found' }]);
    }
    return zone;
  }
  return ShippingZone.findOne({ isActive: true }).sort({ sortOrder: 1, name: 1 }).lean();
}

async function resolveCoupon(code, subtotal) {
  const trimmed = String(code ?? '').trim();
  if (!trimmed) return null;

  try {
    const result = await evaluateCoupon(trimmed, subtotal);
    return { code: result.coupon.code, valid: true, type: result.coupon.type, value: result.coupon.value, discount: result.discount };
  } catch (err) {
    if (err instanceof ApiError) {
      return { code: trimmed.toUpperCase(), valid: false, error: err.message, discount: 0 };
    }
    throw err;
  }
}

/**
 * Re-prices a cart from the database. The browser only sends product ids, variant ids and
 * quantities; every price, shipping charge and discount is calculated here, so a tampered
 * cart can never change what a customer pays.
 */
export async function quoteCart({ items = [], zoneId = null, weightKg = 1, couponCode = '' } = {}) {
  const lines = mergeLines(items);
  const ids = [...new Set(lines.map((l) => String(l.productId)))];

  const [products, zone, blockOutOfStock] = await Promise.all([
    ids.length ? Product.find({ _id: { $in: ids } }).select('-description -faqs').lean() : [],
    resolveZone(zoneId),
    getBoolSetting('block_out_of_stock', false),
  ]);

  const priced = priceLines({
    lines,
    products: new Map(products.map((p) => [String(p._id), p])),
    blockOutOfStock,
  });

  const coupon = await resolveCoupon(couponCode, subtotalOf(priced));

  return finalizeQuote({ lines: priced, zone, weightKg: Math.max(0, Number(weightKg) || 0), coupon });
}