import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { authenticate } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import * as controller from './twoFactor.controller.js';

/** Mounted at /api/account/two-factor. Any signed-in user manages their own 2FA. */
const router = Router();

const limiter = rateLimit({
  windowMs: 60_000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Please try again in a minute.' },
});

router.use(authenticate, limiter);

const confirmSchema = { body: z.object({ code: z.string().trim().min(1, 'Enter the 6-digit code').max(20) }) };
const credentialsSchema = {
  body: z.object({
    password: z.string().max(128).optional(),
    code: z.string().trim().max(20).optional(),
  }),
};

router.get('/', controller.status);
router.post('/', controller.begin);
router.post('/confirm', validate(confirmSchema), controller.confirm);
router.post('/disable', validate(credentialsSchema), controller.disable);
router.post('/recovery-codes', validate(credentialsSchema), controller.regenerate);

export default router;