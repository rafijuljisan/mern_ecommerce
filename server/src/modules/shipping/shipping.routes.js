import { Router } from 'express';
import { ShippingZone } from '../../models/ShippingZone.js';
import { validate } from '../../middleware/validate.js';
import { requirePermission } from '../../middleware/auth.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { createCrud } from '../../utils/crudFactory.js';
import { uniqueSlug } from '../../utils/slug.js';
import { withId } from '../../utils/serialize.js';
import { idParams, listQuery } from '../../validators/common.js';
import { createZoneSchema, updateZoneSchema } from './shipping.schema.js';

const crud = createCrud({
  Model: ShippingZone,
  label: 'Shipping zone',
  searchFields: ['name'],
  sortFields: ['sortOrder', 'name', 'baseCharge', 'createdAt'],
  defaultSort: { sortOrder: 1, name: 1 },
  async beforeSave(body, existing) {
    const data = { ...body };
    if (body.slug) data.slug = await uniqueSlug(ShippingZone, body.slug, { excludeId: existing?._id });
    else if (!existing) data.slug = await uniqueSlug(ShippingZone, body.name);
    else delete data.slug;
    return data;
  },
});

export const publicRoutes = Router();
publicRoutes.get(
  '/',
  asyncHandler(async (_req, res) => {
    const zones = await ShippingZone.find({ isActive: true })
      .sort({ sortOrder: 1, name: 1 })
      .select('name slug baseCharge perKgCharge freeAbove')
      .lean();
    res.json({ success: true, data: zones.map(withId) });
  })
);

export const adminRoutes = Router();
adminRoutes.get('/', requirePermission('shipping-zone.view'), validate({ query: listQuery }), crud.list);
adminRoutes.post('/', requirePermission('shipping-zone.create'), validate(createZoneSchema), crud.create);
adminRoutes.get('/:id', requirePermission('shipping-zone.view'), validate({ params: idParams }), crud.get);
adminRoutes.put('/:id', requirePermission('shipping-zone.edit'), validate({ params: idParams, ...updateZoneSchema }), crud.update);
adminRoutes.delete('/:id', requirePermission('shipping-zone.delete'), validate({ params: idParams }), crud.remove);
