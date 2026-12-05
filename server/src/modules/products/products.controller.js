import { asyncHandler } from '../../utils/asyncHandler.js';
import * as service from './products.service.js';

export const publicList = asyncHandler(async (req, res) => {
  const { items, meta } = await service.publicList(req.query);
  res.json({ success: true, data: items, meta });
});

export const publicDetail = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.publicBySlug(req.params.slug) });
});

export const list = asyncHandler(async (req, res) => {
  const { items, meta } = await service.adminList(req.query);
  res.json({ success: true, data: items, meta });
});

export const get = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.adminGet(req.params.id) });
});

export const create = asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, data: await service.createProduct(req.body) });
});

export const update = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.updateProduct(req.params.id, req.body) });
});

export const remove = asyncHandler(async (req, res) => {
  await service.deleteProduct(req.params.id);
  res.json({ success: true, message: 'Product deleted' });
});

export const toggleActive = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.toggleField(req.params.id, 'isActive') });
});

export const toggleFeatured = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.toggleField(req.params.id, 'isFeatured') });
});

export const bulk = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.bulk(req.body, req.user) });
});

export const checkSku = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.checkSku(req.body) });
});
