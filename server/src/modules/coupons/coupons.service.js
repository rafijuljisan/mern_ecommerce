import { Coupon } from '../../models/Coupon.js';
import { ApiError } from '../../utils/ApiError.js';
import { dhakaToday } from '../../utils/dhaka.js';
import { round2 } from '../../utils/money.js';

/**
 * Checks a coupon against a cart subtotal and returns the discount.
 * Reused by checkout when an order is placed, so the rules live in one place.
 */
export async function evaluateCoupon(code, subtotal) {
  const coupon = await Coupon.findOne({ code: String(code).trim().toUpperCase() }).lean();

  if (!coupon || !coupon.isActive) throw new ApiError(422, 'This coupon code is not valid');
  if (coupon.expiresOn && dhakaToday() > coupon.expiresOn) throw new ApiError(422, 'This coupon has expired');
  if (coupon.minSpend != null && subtotal < coupon.minSpend) {
    throw new ApiError(422, `Spend at least ৳${coupon.minSpend} to use this coupon`);
  }

  const raw = coupon.type === 'percent' ? (subtotal * coupon.value) / 100 : coupon.value;
  const discount = round2(Math.min(raw, subtotal));

  return {
    coupon: { id: String(coupon._id), code: coupon.code, type: coupon.type, value: coupon.value },
    discount,
    total: round2(subtotal - discount),
  };
}
