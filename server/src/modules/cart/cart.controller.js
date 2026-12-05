import { asyncHandler } from '../../utils/asyncHandler.js';
import { quoteCart } from './cart.service.js';

export const quote = asyncHandler(async (req, res) => {
  const { items, zoneId, weightKg, couponCode } = req.body;
  res.json({ success: true, data: await quoteCart({ items, zoneId, weightKg: weightKg ?? 1, couponCode }) });
});