import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { track } from './tracking.service.js';

const router = Router();

const querySchema = z.object({
  query: z.string().trim().min(3, 'Enter your order number or phone number').max(40),
});

// Tight limit: this endpoint is reachable by anyone and looks orders up by a guessable key.
const limiter = rateLimit({
  windowMs: 60_000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: 'Too many lookups. Please wait a minute and try again.' },
});

/** GET /api/track?query=<order number or phone number> */
router.get(
  '/',
  limiter,
  validate({ query: querySchema }),
  asyncHandler(async (req, res) => {
    res.json({ success: true, data: await track(req.query.query) });
  })
);

export default router;