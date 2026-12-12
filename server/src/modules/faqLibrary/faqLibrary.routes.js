import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { requirePermission } from '../../middleware/auth.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { idParams } from '../../validators/common.js';
import { createFaqSchema, faqLibraryQuery, updateFaqSchema } from './faqLibrary.schema.js';
import * as service from './faqLibrary.service.js';

// Laravel guards the FAQ Library page with `dashboard.view`. Anyone who can create or edit a product
// also needs to read it, because the product form imports from it.
const READ = ['dashboard.view', 'products.create', 'products.edit'];
const MANAGE = 'dashboard.view';

export const adminRoutes = Router();

adminRoutes.get(
  '/',
  requirePermission(...READ),
  validate({ query: faqLibraryQuery }),
  asyncHandler(async (req, res) => {
    const { items, meta } = await service.listFaqs(req.query);
    res.json({ success: true, data: items, meta });
  })
);

adminRoutes.post(
  '/',
  requirePermission(MANAGE),
  validate(createFaqSchema),
  asyncHandler(async (req, res) => {
    res.status(201).json({ success: true, data: await service.createFaq(req.body) });
  })
);

adminRoutes.put(
  '/:id',
  requirePermission(MANAGE),
  validate({ params: idParams, ...updateFaqSchema }),
  asyncHandler(async (req, res) => {
    res.json({ success: true, data: await service.updateFaq(req.params.id, req.body) });
  })
);

adminRoutes.delete(
  '/:id',
  requirePermission(MANAGE),
  validate({ params: idParams }),
  asyncHandler(async (req, res) => {
    const { unlinked } = await service.deleteFaq(req.params.id);
    res.json({ success: true, message: 'FAQ removed from the library', data: { unlinked } });
  })
);
