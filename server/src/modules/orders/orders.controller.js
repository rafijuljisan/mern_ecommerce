import { asyncHandler } from '../../utils/asyncHandler.js';
import * as service from './orders.service.js';

export const list = asyncHandler(async (req, res) => {
  const { items, meta } = await service.list(req.query);
  res.json({ success: true, data: items, meta });
});

export const stats = asyncHandler(async (_req, res) => {
  res.json({ success: true, data: await service.stats() });
});

export const confirmations = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.confirmationsReport(req.query) });
});

export const get = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.getDetail(req.params.id) });
});

export const changeStatus = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.changeStatus(req.params.id, req.body, req.user) });
});

export const addNote = asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, data: await service.addNote(req.params.id, req.body.body, req.user) });
});