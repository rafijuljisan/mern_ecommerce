import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middleware/validate.js';
import { requirePermission } from '../../middleware/auth.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { getPublicSettings, listSettings, setSettings } from '../../services/settingsService.js';
import { imageUpload } from '../../middleware/upload.js';
import { deleteImage, imageUrls, saveImage } from '../../services/imageService.js';
import { ApiError } from '../../utils/ApiError.js';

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

const imageDeleteSchema = {
  body: z.object({
    // Only files that live in the settings folder can be deleted through this route.
    file: z.string().regex(/^settings\/[a-f0-9]{32}$/, 'Invalid image reference'),
  }),
};

adminRoutes.post(
  '/images',
  requirePermission('settings.edit'),
  imageUpload,
  asyncHandler(async (req, res) => {
    const [upload] = req.files ?? [];
    if (!upload) throw new ApiError(422, 'Choose an image to upload');

    let saved;
    try {
      saved = await saveImage(upload.buffer, 'settings');
    } catch {
      throw new ApiError(422, 'That file could not be read as an image');
    }

    res.status(201).json({
      success: true,
      data: { file: saved.file, width: saved.width, height: saved.height, urls: imageUrls(saved.file) },
    });
  })
);

adminRoutes.delete(
  '/images',
  requirePermission('settings.edit'),
  validate(imageDeleteSchema),
  asyncHandler(async (req, res) => {
    await deleteImage(req.body.file);
    res.json({ success: true });
  })
);
