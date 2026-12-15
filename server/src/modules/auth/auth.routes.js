import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { validate } from '../../middleware/validate.js';
import { authenticate } from '../../middleware/auth.js';
import { loginSchema, passwordSetupSchema, passwordTokenParams, registerSchema, twoFactorChallengeSchema } from './auth.schema.js';
import * as controller from './auth.controller.js';
import { forgotPasswordSchema } from './auth.customer.schema.js';
import * as customer from './auth.customer.controller.js';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Please try again later.' },
});

router.post('/register', authLimiter, validate(registerSchema), controller.register);
router.post('/login', authLimiter, validate(loginSchema), controller.login);
router.post('/two-factor-challenge', authLimiter, validate(twoFactorChallengeSchema), controller.twoFactorChallenge);
router.post('/refresh', controller.refresh);
router.post('/logout', controller.logout);
router.post('/logout-all', authenticate, controller.logoutAll);
router.get('/me', authenticate, controller.me);
router.get('/password-setup/:token', authLimiter, validate(passwordTokenParams), controller.passwordSetupInfo);
router.post('/password-setup', authLimiter, validate(passwordSetupSchema), controller.passwordSetup);

// Customer extras: forgot password and Google / Facebook sign-in.
router.post('/forgot-password', authLimiter, validate(forgotPasswordSchema), customer.forgotPassword);
router.get('/providers', customer.providers);
router.get('/social/:provider/redirect', authLimiter, customer.socialRedirect);
router.get('/social/:provider/callback', authLimiter, customer.socialCallback);

export default router;
