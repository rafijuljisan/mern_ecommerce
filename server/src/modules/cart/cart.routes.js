import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { validate } from '../../middleware/validate.js';
import { quoteSchema } from './cart.schema.js';
import * as controller from './cart.controller.js';

const router = Router();

const limiter = rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: 'draft-7', legacyHeaders: false });

/**
 * POST /api/cart/quote
 * body: { items: [{ productId, variantId?, quantity, expectedPrice? }], zoneId?, weightKg?, couponCode? }
 * The cart itself lives in the browser; call this whenever it changes to get live prices,
 * stock warnings, shipping, coupon discount and the total.
 */
router.post('/quote', limiter, validate(quoteSchema), controller.quote);

export default router;