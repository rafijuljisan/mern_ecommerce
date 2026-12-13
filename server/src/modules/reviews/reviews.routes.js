import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { imageUpload } from '../../middleware/upload.js';
import { optionalAuth, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { idParams } from '../../validators/common.js';
import { slugParams } from '../products/products.schema.js';
import {
  adminReviewQuery,
  bulkReviewSchema,
  createReviewSchema,
  publicReviewQuery,
  submitReviewSchema,
  updateReviewSchema,
} from './reviews.schema.js';
import * as service from './reviews.service.js';
import { ProductReview } from '../../models/ProductReview.js';
import { presentPublicReview } from './reviews.presenter.js';

/* --------------------------------- storefront --------------------------------- */
// Mounted at /api/products, next to the product routes:
//   GET  /api/products/:slug/reviews    approved reviews + rating summary
//   POST /api/products/:slug/reviews    multipart: reviewerName, reviewerEmail, rating, title, body, files[]

const submitLimiter = rateLimit({
  windowMs: 60 * 60_000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: 'You have sent several reviews already. Please try again later.' },
});

export const publicRoutes = Router();

// GET /api/products/reviews/featured?limit=3: latest 4-5 star approved reviews with text, for the home page.
publicRoutes.get(
  '/reviews/featured',
  asyncHandler(async (req, res) => {
    const limit = Math.min(12, Math.max(1, Math.trunc(Number(req.query.limit)) || 3));

    const rows = await ProductReview.find({ isApproved: true, rating: { $gte: 4 }, body: { $nin: [null, ''] } })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    res.json({ success: true, data: rows.map(presentPublicReview) });
  })
);

publicRoutes.get(
  '/:slug/reviews',
  validate({ params: slugParams, query: publicReviewQuery }),
  asyncHandler(async (req, res) => {
    const { items, meta } = await service.publicList(req.params.slug, req.query);
    res.json({ success: true, data: items, meta });
  })
);

publicRoutes.post(
  '/:slug/reviews',
  submitLimiter,
  optionalAuth,
  imageUpload, // multer must run before validation: it fills req.body from the multipart fields
  validate({ params: slugParams, ...submitReviewSchema }),
  asyncHandler(async (req, res) => {
    // Bots fill the hidden "website" field: answer as if it worked, store nothing.
    if (!req.body.website) {
      await service.submitReview({ slug: req.params.slug, body: req.body, files: req.files ?? [], user: req.user ?? null, ip: req.ip });
    }

    res.status(201).json({ success: true, message: 'Thank you! Your review will appear once it has been approved.' });
  })
);

/* ----------------------------------- admin ----------------------------------- */

export const adminRoutes = Router();

adminRoutes.get(
  '/',
  requirePermission('product-reviews.view'),
  validate({ query: adminReviewQuery }),
  asyncHandler(async (req, res) => {
    const { items, meta } = await service.adminList(req.query);
    res.json({ success: true, data: items, meta });
  })
);

// Fixed paths must be declared before "/:id".
adminRoutes.get(
  '/summary',
  requirePermission('product-reviews.view'),
  asyncHandler(async (_req, res) => {
    res.json({ success: true, data: await service.adminSummary() });
  })
);

adminRoutes.post(
  '/bulk',
  requirePermission('product-reviews.edit', 'product-reviews.delete'),
  validate(bulkReviewSchema),
  asyncHandler(async (req, res) => {
    res.json({ success: true, data: await service.bulkReviews(req.body, req.user) });
  })
);

adminRoutes.post(
  '/',
  requirePermission('product-reviews.edit'),
  validate(createReviewSchema),
  asyncHandler(async (req, res) => {
    res.status(201).json({ success: true, data: await service.createReview(req.body) });
  })
);

adminRoutes.get(
  '/:id',
  requirePermission('product-reviews.view'),
  validate({ params: idParams }),
  asyncHandler(async (req, res) => {
    res.json({ success: true, data: await service.adminGet(req.params.id) });
  })
);

adminRoutes.put(
  '/:id',
  requirePermission('product-reviews.edit'),
  validate({ params: idParams, ...updateReviewSchema }),
  asyncHandler(async (req, res) => {
    res.json({ success: true, data: await service.updateReview(req.params.id, req.body) });
  })
);

adminRoutes.post(
  '/:id/approve',
  requirePermission('product-reviews.edit'),
  validate({ params: idParams }),
  asyncHandler(async (req, res) => {
    res.json({ success: true, data: await service.approveReview(req.params.id) });
  })
);

adminRoutes.post(
  '/:id/reject',
  requirePermission('product-reviews.edit'),
  validate({ params: idParams }),
  asyncHandler(async (req, res) => {
    res.json({ success: true, data: await service.rejectReview(req.params.id) });
  })
);

adminRoutes.delete(
  '/:id',
  requirePermission('product-reviews.delete'),
  validate({ params: idParams }),
  asyncHandler(async (req, res) => {
    await service.deleteReview(req.params.id);
    res.json({ success: true, message: 'Review deleted' });
  })
);
