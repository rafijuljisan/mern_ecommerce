import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { optionalAuth } from '../../middleware/auth.js';
import { antifraud } from '../../config/antifraud.js';
import * as controller from './checkout.controller.js';

const router = Router();

// Layer 7 of the Laravel fraud guard: limit order submissions per IP.
const placeLimiter = rateLimit({
  windowMs: antifraud.rateLimitDecaySeconds * 1000,
  limit: antifraud.rateLimitAttempts,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Please wait a moment and try again.' },
});

/** Visible/required checkout fields (admin settings), active shipping zones, payment methods. */
router.get('/config', controller.options);

/** Place an order. Sends the Authorization header when the customer is logged in (optional). */
router.post('/orders', placeLimiter, optionalAuth, controller.place);

/** Order success page. Needs the order token from placing the order (x-order-token) or the owner's login. */
router.get('/orders/:id/success', optionalAuth, controller.success);

export default router;