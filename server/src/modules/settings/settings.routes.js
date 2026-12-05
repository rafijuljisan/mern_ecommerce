import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middleware/validate.js';
import { requirePermission } from '../../middleware/auth.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { getPublicSettings, listSettings, setSettings } from '../../services/settingsService.js';

const value = z.union([z.string().max(20000), z.number(), z.boolean(), z.null(), z.array(z.any()), z.record(z.any())]);

const updateSchema = {
  body: z.object({
    entries: z
      .array(
        z.object({
          key: z.string().trim().toLowerCase().regex(/^[a-z0-9_.-]{1,100}$/, 'Use a-z, 0-9, _ . - only'),
          value,
          isPublic: z.boolean().optional(),
        })
      )
      .min(1)
      .max(100),
  }),
};

export const publicRoutes = Router();
publicRoutes.get(
  '/public',
  asyncHandler(async (_req, res) => {
    res.set('Cache-Control', 'public, max-age=60');
    res.json({ success: true, data: await getPublicSettings() });
  })
);

export const adminRoutes = Router();
adminRoutes.get(
  '/',
  requirePermission('settings.view'),
  asyncHandler(async (_req, res) => {
    res.json({ success: true, data: await listSettings() });
  })
);
adminRoutes.put(
  '/',
  requirePermission('settings.edit'),
  validate(updateSchema),
  asyncHandler(async (req, res) => {
    await setSettings(req.body.entries);
    res.json({ success: true, data: await listSettings() });
  })
);
