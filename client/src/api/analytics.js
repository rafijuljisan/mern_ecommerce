import { api } from '@/lib/api';

export const ANALYTICS_KEY = ['admin', 'analytics'];

/** params: { period, from, to, basis } */
export async function fetchReport(params) {
  const { data } = await api.get('/admin/analytics/report', { params });
  return data.data;
}

/** range: 'today' | '7d' | '30d' */
export async function fetchVisitors(range) {
  const { data } = await api.get('/admin/analytics/visitors', { params: { range } });
  return data.data;
}

/** params: { dateStart, dateEnd, basis }. Resolves { total, items: [{ key, label, orders, revenue, ... }] } */
export async function fetchTrafficSources(params) {
  const { data } = await api.get('/admin/analytics/traffic-sources', { params });
  return data.data;
}

// A failed download comes back as a Blob; turn it back into the JSON the error parser understands.
async function readableError(error) {
  const blob = error?.response?.data;
  if (blob instanceof Blob) {
    try {
      error.response.data = JSON.parse(await blob.text());
    } catch {
      // keep the original error
    }
  }
  return error;
}

/** kind: 'sales.csv' | 'products.csv' | 'report.pdf'. Starts a browser download. */
export async function downloadExport(kind, params) {
  try {
    const response = await api.get(`/admin/analytics/export/${kind}`, {
      params,
      responseType: 'blob',
      timeout: 120_000,
    });

    const match = /filename="?([^";]+)"?/i.exec(response.headers['content-disposition'] ?? '');
    const url = URL.createObjectURL(response.data);
    const link = document.createElement('a');
    link.href = url;
    link.download = match?.[1] ?? `analytics-${kind}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  } catch (error) {
    throw await readableError(error);
  }
}