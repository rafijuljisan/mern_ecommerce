import { api } from '@/lib/api';

const send = async (method, url, payload) => {
  const { data } = await api({ method, url, data: payload });
  return { order: data.data, message: data.message };
};

export const checkFraud = (id) => send('post', `/admin/orders/${id}/fraud/check`);
export const recheckSteadfast = (id) => send('post', `/admin/orders/${id}/steadfast-check`);
export const markFraud = (id) => send('post', `/admin/orders/${id}/fraud/mark-fraud`, { blacklistPhone: true });
export const markSafe = (id) => send('post', `/admin/orders/${id}/fraud/mark-safe`);
export const clearFlag = (id) => send('post', `/admin/orders/${id}/fraud/clear-flag`);
export const cancelAndFlag = (id, reason) => send('post', `/admin/orders/${id}/fraud/cancel-and-flag`, { reason });
export const confirmPurchase = (id) => send('post', `/admin/orders/${id}/purchase/confirm`);
export const resendPurchase = (id) => send('post', `/admin/orders/${id}/purchase/resend`);

export const ipLocationKey = (id) => ['admin', 'orders', 'ip-location', id];

export async function fetchIpLocation(id) {
  const { data } = await api.get(`/admin/orders/${id}/ip-location`);
  return data.data;
}