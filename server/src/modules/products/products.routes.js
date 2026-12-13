import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { requirePermission } from '../../middleware/auth.js';
import { idParams } from '../../validators/common.js';
import {
  adminProductQuery,
  bulkSchema,
  checkSkuSchema,
  createProductSchema,
  publicProductQuery,
  slugParams,
  updateProductSchema,
} from './products.schema.js';
import * as controller from './products.controller.js';
import { imageUpload } from '../../middleware/upload.js';
import { imageUrls, saveImage } from '../../services/imageService.js';
import { ApiError } from '../../utils/ApiError.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

// Folders the admin product form may upload into (gallery/OG images, and images pasted into the editor).
const UPLOAD_FOLDERS = ['products', 'editor'];

export const publicRoutes = Router();
publicRoutes.get('/', validate({ query: publicProductQuery }), controller.publicList);
publicRoutes.get('/:slug', validate({ params: slugParams }), controller.publicDetail);

export const adminRoutes = Router();
adminRoutes.get('/', requirePermission('products.view'), validate({ query: adminProductQuery }), controller.list);
adminRoutes.post('/', requirePermission('products.create'), validate(createProductSchema), controller.create);

// Fixed paths must be declared before "/:id".
adminRoutes.post('/check-sku', requirePermission('products.view'), validate(checkSkuSchema), controller.checkSku);
adminRoutes.post('/bulk', requirePermission('products.edit'), validate(bulkSchema), controller.bulk);

adminRoutes.post(
  '/images',
  requirePermission('products.create', 'products.edit'),
  imageUpload,
  asyncHandler(async (req, res) => {
    const [upload] = req.files ?? [];
    if (!upload) throw new ApiError(422, 'Choose an image to upload');

    const folder = UPLOAD_FOLDERS.includes(req.query.folder) ? req.query.folder : 'products';

    let saved;
    try {
      saved = await saveImage(upload.buffer, folder);
    } catch (error) {
      console.error('[products/images] saveImage failed:', {
        name: upload.originalname,
        mimetype: upload.mimetype,
        bytes: upload.size,
        head: upload.buffer.subarray(0, 12).toString('hex'),
        error: error.stack || error.message,
      });
      throw new ApiError(422, 'That file could not be read as an image');
    }

    res.status(201).json({
      success: true,
      data: { file: saved.file, width: saved.width, height: saved.height, urls: imageUrls(saved.file) },
    });
  })
);

adminRoutes.get('/:id', requirePermission('products.view'), validate({ params: idParams }), controller.get);
adminRoutes.put(
  '/:id',
  requirePermission('products.edit'),
  validate({ params: idParams, ...updateProductSchema }),
  controller.update
);
adminRoutes.post('/:id/toggle-active', requirePermission('products.edit'), validate({ params: idParams }), controller.toggleActive);
adminRoutes.post('/:id/toggle-featured', requirePermission('products.edit'), validate({ params: idParams }), controller.toggleFeatured);
adminRoutes.delete('/:id', requirePermission('products.delete'), validate({ params: idParams }), controller.remove);
