import { round2 } from '../../utils/money.js';

/**
 * Port of ShippingZone::calculateCharge(). Free when `forceFree` (every cart item is
 * free-shipping) or the subtotal reaches the zone's free-above threshold; otherwise
 * base charge + weight (kg) x per-kg charge. The threshold is checked against the
 * subtotal BEFORE any coupon discount, exactly like the Laravel checkout.
 */
export function calculateShippingCharge(zone, subtotal, weightKg = 0, forceFree = false) {
  if (forceFree) return 0;
  if (zone.freeAbove != null && subtotal >= zone.freeAbove) return 0;
  return round2((zone.baseCharge ?? 0) + weightKg * (zone.perKgCharge ?? 0));
}