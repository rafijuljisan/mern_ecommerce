import { asyncHandler } from '../../utils/asyncHandler.js';
import * as searchService from './search.service.js';

export const search = asyncHandler(async (req, res) => {
  const data = await searchService.globalSearch(req.query.q, req.user);
  res.json({ success: true, data });
});