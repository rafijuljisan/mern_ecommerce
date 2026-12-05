import { asyncHandler } from '../../utils/asyncHandler.js';
import * as service from './orders.create.service.js';

export const create = asyncHandler(async (req, res) => {
  const { order, message, warnings, purchaseSent } = await service.createAdminOrder(req.body, null, req.user);
  res.status(201).json({ success: true, data: order, meta: { message, warnings, purchaseSent } });
});

export const confirmIncomplete = asyncHandler(async (req, res) => {
  const { order, message, warnings, purchaseSent } = await service.createAdminOrder(req.body, req.params.id, req.user);
  res.status(201).json({ success: true, data: order, meta: { message, warnings, purchaseSent } });
});

export const options = asyncHandler(async (_req, res) => {
  res.json({ success: true, data: await service.orderFormOptions() });
});

export const products = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.searchProducts(req.query.q) });
});

export const shippingQuote = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { shippingCost: await service.quoteShipping(req.body.zoneId, req.body.items) } });
});

export const reorderDraft = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.reorderDraft(req.params.id) });
});