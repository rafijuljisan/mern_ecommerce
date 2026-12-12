import { asyncHandler } from '../../utils/asyncHandler.js';
import * as service from './loginAttempts.service.js';

export const list = asyncHandler(async (req, res) => {
  const { items, meta } = await service.listAttempts(req.query);
  res.json({ success: true, data: items, meta });
});

export const summary = asyncHandler(async (_req, res) => {
  res.json({ success: true, data: await service.attemptSummary() });
});