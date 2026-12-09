import { api } from '@/lib/api';

export const TRAFFIC_SOURCES_KEY = ['admin', 'orders', 'traffic-sources'];

const send = async (method, url, payload) => {
  const { data } = await api({ method, url, data: payload });
  return { order: data.data, message: data.message };
};

export const releaseHold = (id) => send('post', `/admin/orders/${id}/release-hold`);
export const releaseSchedule = (id) => send('post', `/admin/orders/${id}/release-schedule`);

/** status: unpaid | paid | refunded */
export const updatePaymentStatus = (id, status) => send('patch', `/admin/orders/${id}/payment-status`, { status });

/** payload: { name, email, phone, address, city, postal, notes } */
export const updateCustomer = (id, payload) => send('patch', `/admin/orders/${id}/customer`, payload);

/** payload: { trackingNumber, trackingUrl } */
export const updateTracking = (id, payload) => send('patch', `/admin/orders/${id}/tracking`, payload);

export const updateTrafficSource = (id, source) => send('patch', `/admin/orders/${id}/traffic-source`, { source });

export const markDirectDelivery = (id, note) => send('post', `/admin/orders/${id}/direct-delivery`, { note: note || undefined });
export const revertDirectDelivery = (id) => send('post', `/admin/orders/${id}/direct-delivery/undo`);

/** items: [{ id, quantity, unitPrice }] */
export const updateItems = (id, items) => send('put', `/admin/orders/${id}/items`, { items });

export const cancelCarrybeeParcel = (id, reason) => send('post', `/admin/orders/${id}/courier/cancel`, { reason: reason || undefined });

/** [{ value, label }] */
export async function fetchTrafficSources() {
  const { data } = await api.get('/admin/orders/traffic-sources');
  return data.data;
}