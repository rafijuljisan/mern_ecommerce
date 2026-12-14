import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { optionalAuth } from '../../middleware/auth.js';
import * as controller from './visitors.controller.js';

/** Public routes, mounted under /api/t. Beacons never show errors to the visitor. */
export const publicRoutes = Router();

const quiet = (limit) =>
  rateLimit({
    windowMs: 60_000,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, res) => res.status(204).end(),
  });

const beaconLimiter = quiet(300);
const searchLimiter = quiet(60);

publicRoutes.post('/pv', beaconLimiter, controller.pageView);
publicRoutes.post('/ping', beaconLimiter, controller.ping);
publicRoutes.post('/event', beaconLimiter, controller.event);

publicRoutes.post('/search', searchLimiter, optionalAuth, controller.search);
publicRoutes.get('/search/popular', searchLimiter, controller.popular);
publicRoutes.get('/search/recent', searchLimiter, optionalAuth, controller.recent);
publicRoutes.delete('/search/recent', searchLimiter, optionalAuth, controller.clearRecent);