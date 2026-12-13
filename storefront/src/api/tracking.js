import { api } from '@/lib/api';

export const trackingKey = (query) => ['tracking', query];

/**
 * GET /api/track?query=<order number or phone number>.
 * Resolves { type: 'order', order } for one order, or { type: 'list', orders } when a phone number has several.
 * Rejects with an Error whose message is safe to show the customer (not found, too many lookups, offline).
 */
export async function fetchTracking(query) {
  try {
    const { data } = await api.get('/track', { params: { query } });
    return data.data;
  } catch (error) {
    const status = error.response?.status ?? null;
    const message = status && status < 500 ? error.response?.data?.message : null;

    throw Object.assign(new Error(message || 'We could not look up your order right now. Please try again in a moment.'), { status });
  }
}