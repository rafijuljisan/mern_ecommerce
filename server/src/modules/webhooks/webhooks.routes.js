import { Router } from 'express';
import { carrybeeWebhook } from './carrybee.webhook.js';
import { steadfastWebhook } from './steadfast.webhook.js';

/** Courier callbacks: authenticated by the secrets in Settings, not by user tokens. */
const router = Router();

router.post('/steadfast', steadfastWebhook);
router.post('/carrybee', carrybeeWebhook);

export default router;