import { api } from '@/lib/api';
import { ORDERS_KEY } from '@/api/orders';

export const STEADFAST_LOCATIONS_KEY = [...ORDERS_KEY, 'steadfast-locations'];

/** POST helper: resolves { message, done, skipped }. */
async function bulkPost(url, payload) {
  const { data } = await api.post(url, payload);
  return { message: data.message, done: data.data.done, skipped: data.data.skipped };
}

export const bulkStatus = (ids, { status, reason }) => bulkPost('/admin/orders/bulk/status', { ids, status, reason });
export const bulkMarkPaid = (ids) => bulkPost('/admin/orders/bulk/mark-paid', { ids });
export const bulkSyncCourier = (ids) => bulkPost('/admin/orders/bulk/sync-courier', { ids });
export const bulkConfirmPurchase = (ids) => bulkPost('/admin/orders/bulk/confirm-purchase', { ids });

/** { districtName, thanaName } */
export const bulkDispatch = (ids, location) => bulkPost('/admin/orders/bulk/dispatch', { ids, ...location });

/** { usingFallback, districts: [{ name, thanas }] } */
export async function fetchSteadfastLocations() {
  const { data } = await api.get('/admin/orders/steadfast/locations');
  return data.data;
}

/* ------------------------------ files (PDF / CSV) ------------------------------ */

/** Error bodies of blob requests arrive as a Blob: turn them back into JSON so parseApiError works. */
export async function blobRequest(config) {
  try {
    return await api({ ...config, responseType: 'blob' });
  } catch (error) {
    const body = error.response?.data;
    if (body instanceof Blob) {
      try {
        error.response.data = JSON.parse(await body.text());
      } catch {
        error.response.data = {};
      }
    }
    throw error;
  }
}

export function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function downloadInvoice(id, orderNumber) {
  const response = await blobRequest({ method: 'get', url: `/admin/orders/${id}/invoice` });
  saveBlob(response.data, `invoice-${String(orderNumber).replace(/[^A-Za-z0-9._-]/g, '_')}.pdf`);
}

/** Opens the label PDF in a new tab (downloads it when the browser blocks the pop-up). size: '2x3' | '3x3' */
export async function printLabels(ids, size = '2x3') {
  const response = await blobRequest({ method: 'post', url: '/admin/orders/labels', data: { ids, size } });
  const blob = new Blob([response.data], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);

  if (!window.open(url, '_blank')) saveBlob(blob, 'thermal-labels.pdf');
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Exports every order matching the list filters (page and limit are ignored by the server). */
export async function exportOrders(params) {
  const { page, limit, ...filters } = params;
  const response = await blobRequest({ method: 'get', url: '/admin/orders/export', params: filters });
  saveBlob(response.data, `orders-${new Date().toISOString().slice(0, 10)}.csv`);
}