import { Router } from 'express';
import { Banner } from '../../models/Banner.js';
import { validate } from '../../middleware/validate.js';
import { requirePermission } from '../../middleware/auth.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { createCrud } from '../../utils/crudFactory.js';
import { withId } from '../../utils/serialize.js';
import { deleteImages, extractPalette, imageUrls } from '../../services/imageService.js';
import { idParams, listQuery } from '../../validators/common.js';
import { createBannerSchema, publicBannerQuery, updateBannerSchema } from './banners.schema.js';

const serialize = (b) => ({ ...b, imageUrls: imageUrls(b.image), mobileImageUrls: imageUrls(b.mobileImage) });

/** Recomputes the auto colours when the image changes (and backfills banners saved before this existed). */
async function beforeSave(body, existing) {
  const data = { ...body };
  const imageChanged = data.image !== undefined && data.image !== existing?.image;
  const needsBackfill = Boolean(existing) && !existing.autoColorA;

  if (imageChanged || needsBackfill) {
    const palette = await extractPalette(data.image ?? existing?.image);
    data.autoColorA = palette?.primary ?? null;
    data.autoColorB = palette?.secondary ?? null;
  }

  return data;
}

const crud = createCrud({
  Model: Banner,
  label: 'Banner',
  searchFields: ['title'],
  filterFields: ['bannerType'],
  sortFields: ['sortOrder', 'createdAt', 'title'],
  serialize,
  beforeSave,
  afterDelete: (doc) => deleteImages([doc.image, doc.mobileImage]),
  afterUpdate: (before, after) =>
    deleteImages([before.image, before.mobileImage].filter((f) => f && f !== after.image && f !== after.mobileImage)),
});

export const publicRoutes = Router();
publicRoutes.get(
  '/',
  validate({ query: publicBannerQuery }),
  asyncHandler(async (req, res) => {
    const filter = { isActive: true, ...(req.query.type ? { bannerType: req.query.type } : {}) };
    const rows = await Banner.find(filter).sort({ sortOrder: 1, _id: -1 }).lean();
    res.json({ success: true, data: rows.map((r) => serialize(withId(r))) });
  })
);

export const adminRoutes = Router();
adminRoutes.get('/', requirePermission('banners.view'), validate({ query: listQuery }), crud.list);
adminRoutes.post('/', requirePermission('banners.create'), validate(createBannerSchema), crud.create);
adminRoutes.get('/:id', requirePermission('banners.view'), validate({ params: idParams }), crud.get);
adminRoutes.put('/:id', requirePermission('banners.edit'), validate({ params: idParams, ...updateBannerSchema }), crud.update);
adminRoutes.delete('/:id', requirePermission('banners.delete'), validate({ params: idParams }), crud.remove);
