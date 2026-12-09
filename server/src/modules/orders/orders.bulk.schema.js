import { z } from 'zod';
import { STATUS_FLOW } from '../../config/orderStatus.js';
import { objectId } from '../../validators/common.js';

const idList = (max) =>
  z
    .array(objectId, { required_error: 'Select at least one order' })
    .min(1, 'Select at least one order')
    .max(max, `Select at most ${max} orders at a time`)
    .transform((ids) => [...new Set(ids)]);

const blank = (value) => (value === '' || value === null ? undefined : value);

// Scheduled needs a date and Lost belongs to Stock Incidents, so neither is allowed in bulk.
const BULK_STATUSES = STATUS_FLOW.filter((status) => !['scheduled', 'lost'].includes(status));

export const bulkStatusSchema = {
  body: z
    .object({
      ids: idList(100),
      status: z.enum(BULK_STATUSES),
      reason: z.preprocess(blank, z.string().trim().max(255).optional()),
    })
    .superRefine((value, ctx) => {
      if (value.status === 'cancelled' && (!value.reason || value.reason.length < 3)) {
        ctx.addIssue({ code: 'custom', path: ['reason'], message: 'A cancel reason of at least 3 characters is required' });
      }
    }),
};

export const bulkIdsSchema = { body: z.object({ ids: idList(100) }) };

export const bulkSyncSchema = { body: z.object({ ids: idList(25) }) };

export const bulkDispatchSchema = {
  body: z.object({
    ids: idList(25),
    districtName: z.string().trim().min(1, 'Select a district').max(100),
    thanaName: z.string().trim().min(1, 'Select a thana').max(100),
  }),
};

export const labelsSchema = {
  body: z.object({
    ids: idList(50),
    size: z.enum(['2x3', '3x3']).default('2x3'),
  }),
};