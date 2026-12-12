import { asyncHandler } from '../../utils/asyncHandler.js';
import * as service from './twoFactor.service.js';

const ok = (res, data, message) => res.json({ success: true, ...(message ? { message } : {}), data });

export const status = asyncHandler(async (req, res) => ok(res, await service.status(req.user._id)));

export const begin = asyncHandler(async (req, res) => ok(res, await service.begin(req.user._id)));

export const confirm = asyncHandler(async (req, res) =>
  ok(res, await service.confirm(req.user._id, req.body.code), 'Two-factor authentication is on.')
);

export const disable = asyncHandler(async (req, res) =>
  ok(res, await service.disable(req.user._id, req.body), 'Two-factor authentication is off.')
);

export const regenerate = asyncHandler(async (req, res) =>
  ok(res, await service.regenerateRecoveryCodes(req.user._id, req.body), 'New recovery codes generated.')
);