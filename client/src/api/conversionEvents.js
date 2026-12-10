import { api } from '@/lib/api';

export const CONVERSION_EVENTS_KEY = ['admin', 'conversion-events'];

/** Resolves { items, meta: { page, limit, total, totalPages } }. */
export async function fetchConversionEvents(params) {
  const { data } = await api.get('/admin/conversion-events', { params });
  return { items: data.data, meta: data.meta };
}

/** { stats: { total, sent, pending, failed, today }, eventNames: string[] } */
export async function fetchConversionSummary() {
  const { data } = await api.get('/admin/conversion-events/summary');
  return data.data;
}

/** One event with its (secret-free) request and response payloads. */
export async function fetchConversionEvent(id) {
  const { data } = await api.get(`/admin/conversion-events/${id}`);
  return data.data;
}

/** Resolves { requeued, skipped }. */
export async function resendConversionEvents(ids) {
  const { data } = await api.post('/admin/conversion-events/resend', { ids });
  return data.data;
}

/** Resolves { requeued, skipped, hasMore }. */
export async function resendFailedConversionEvents() {
  const { data } = await api.post('/admin/conversion-events/resend-failed');
  return data.data;
}