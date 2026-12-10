import { z } from 'zod';
import { BASES, PERIODS } from '../../services/analyticsReport.js';

// Blank values from the browser count as "not provided".
const day = z.preprocess((value) => (value === '' ? undefined : value), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD').optional());

const basis = z.enum(BASES).default('sales');

export const reportQuery = {
  query: z.object({ period: z.enum(PERIODS).default('monthly'), from: day, to: day, basis }),
};

export const trafficQuery = {
  query: z.object({ dateStart: day, dateEnd: day, basis }),
};

export const visitorsQuery = {
  query: z.object({ range: z.enum(['today', '7d', '30d']).default('7d') }),
};