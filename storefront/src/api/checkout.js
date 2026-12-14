import { api } from '@/lib/api';

export const CHECKOUT_CONFIG_KEY = ['checkout', 'config'];

/** Visible/required checkout fields (admin settings), active shipping zones and payment methods. */
export async function fetchCheckoutConfig() {
  const { data } = await api.get('/checkout/config');
  return data.data;
}

/** Server-side pricing of the browser cart: prices, stock warnings, shipping, coupon and total. */
export async function quoteCart(payload) {
  const { data } = await api.post('/cart/quote', payload);
  return data.data;
}

/** Places an order. Resolves { order, accessToken } (order is null when the honeypot caught a bot). */
export async function placeOrder(body) {
  const { data } = await api.post('/checkout/orders', body);
  return data.data;
}

export async function fetchOrderSuccess(id, token) {
  const { data } = await api.get(`/checkout/orders/${encodeURIComponent(id)}/success`, {
    headers: token ? { 'x-order-token': token } : undefined,
  });
  return data.data;
}

/** Abandoned-checkout lead (debounced while typing). Never throws. */
export function saveLead(payload) {
  return api.post('/leads/autosave', payload).catch(() => {});
}

/** Page-leave save. text/plain keeps it a simple request, so no CORS preflight can cancel it. */
export function beaconLead(payload) {
  try {
    const url = `${api.defaults.baseURL}/leads/autosave`;
    const body = JSON.stringify(payload);
    const queued = navigator.sendBeacon?.(url, new Blob([body], { type: 'text/plain' }));
    if (!queued) fetch(url, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'text/plain' }, body }).catch(() => {});
  } catch {
    /* a lead is a nice-to-have, never an error */
  }
}
