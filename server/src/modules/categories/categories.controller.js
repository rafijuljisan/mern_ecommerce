import { asyncHandler } from '../../utils/asyncHandler.js';
import * as service from './categories.service.js';

export const publicTree = asyncHandler(async (req, res) => {
  const data = await service.publicTree({ menuOnly: req.query.menu === true });
  res.json({ success: true, data });
});

export const list = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.adminList(req.query) });
});

export const get = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.adminGet(req.params.id) });
});

export const create = asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, data: await service.createCategory(req.body) });
});

export const update = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.updateCategory(req.params.id, req.body) });
});

export const remove = asyncHandler(async (req, res) => {
  await service.deleteCategory(req.params.id);
  res.json({ success: true, message: 'Category deleted' });
});

export const reorder = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.reorderCategories(req.body) });
});
