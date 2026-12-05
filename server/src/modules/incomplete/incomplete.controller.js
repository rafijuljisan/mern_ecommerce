import { asyncHandler } from '../../utils/asyncHandler.js';
import { CALL_STATUSES } from '../../config/incompleteOrder.js';
import { captureLead, readBeaconBody, requestContext } from './incomplete.capture.js';
import * as service from './incomplete.service.js';

/** Public: debounced autosave and page-leave beacon. Always 204, never reveals anything. */
export const autosave = asyncHandler(async (req, res) => {
  await captureLead(readBeaconBody(req), requestContext(req));
  res.status(204).end();
});

export const callStatuses = (_req, res) => {
  res.json({ success: true, data: Object.entries(CALL_STATUSES).map(([key, v]) => ({ key, ...v })) });
};

export const list = asyncHandler(async (req, res) => {
  const { items, meta } = await service.list(req.query);
  res.json({ success: true, data: items, meta });
});

export const get = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.get(req.params.id) });
});

export const updateCallStatus = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.updateCallStatus(req.params.id, req.body.status, req.user) });
});

export const abandon = asyncHandler(async (req, res) => {
  await service.abandon(req.params.id);
  res.json({ success: true, message: 'Marked as abandoned.' });
});

export const remove = asyncHandler(async (req, res) => {
  await service.remove(req.params.id);
  res.json({ success: true, message: 'Incomplete order removed.' });
});

export const exportCsv = asyncHandler(async (req, res) => service.streamCsv(req.query, res));