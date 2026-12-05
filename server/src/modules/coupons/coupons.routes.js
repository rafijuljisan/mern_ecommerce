import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { Coupon } from '../../models/Coupon.js';
import { validate } from '../../middleware/validate.js';
import { requirePermission } from '../../middleware/auth.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { createCrud } from '../../utils/crudFactory.js';
import { idParams, listQuery } from '../../validators/common.js';
import { createCouponSchema, updateCouponSchema, validateCouponSchema } from './coupons.schema.js';
import { evaluateCoupon } from './coupons.service.js';

const crud = createCrud({
  Model: Coupon,
  label: 'Coupon',
  searchFields: ['code'],
  filterFields: ['type'],
  sortFields: ['createdAt', 'code', 'expiresOn', 'value'],
  defaultSort: { createdAt: -1 },
});

export const publicRoutes = Router();
publicRoutes.post(
  '/validate',
  rateLimit({ windowMs: 60_000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false }),
  validate(validateCouponSchema),
  asyncHandler(async (req, res) => {
    res.json({ success: true, data: await evaluateCoupon(req.body.code, req.body.subtotal) });
  })
);

export const adminRoutes = Router();
adminRoutes.get('/', requirePermission('coupons.view'), validate({ query: listQuery }), crud.list);
adminRoutes.post('/', requirePermission('coupons.create'), validate(createCouponSchema), crud.create);
adminRoutes.get('/:id', requirePermission('coupons.view'), validate({ params: idParams }), crud.get);
adminRoutes.put('/:id', requirePermission('coupons.edit'), validate({ params: idParams, ...updateCouponSchema }), crud.update);
adminRoutes.delete('/:id', requirePermission('coupons.delete'), validate({ params: idParams }), crud.remove);
