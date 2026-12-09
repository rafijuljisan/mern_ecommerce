import { api } from '@/lib/api';
import { ORDER_LIST_KEY, ORDER_STATS_KEY, orderKey } from '@/api/orders';

export const courierOptionsKey = (id) => ['admin', 'orders', 'courier-options', id];
export const carrybeeKey = (...parts) => ['admin', 'orders', 'carrybee', ...parts];
export const PICKUP_KEY = ['admin', 'orders', 'pickup'];

/** Booking screen data: destination, suggested weight, Steadfast districts, Carrybee stores / cities. */
export async function fetchCourierOptions(id) {
  const { data } = await api.get(`/admin/orders/${id}/courier/options`);
  return data.data;
}

/** payload: { courier, districtName?, thanaName?, cityId?, zoneId?, areaId?, storeId?, deliveryType?, weightGrams? } */
export async function bookCourier(id, payload) {
  const { data } = await api.post(`/admin/orders/${id}/courier/book`, payload);
  return { order: data.data, message: data.message };
}

export async function syncCourier(id) {
  const { data } = await api.post(`/admin/orders/${id}/courier/sync`);
  return { order: data.data, message: data.message, changedTo: data.meta?.changedTo ?? null };
}

export async function requestReturn(id, reason) {
  const { data } = await api.post(`/admin/orders/${id}/return-request`, { reason: reason || undefined });
  return { order: data.data, message: data.message };
}

export async function syncReturn(id) {
  const { data } = await api.post(`/admin/orders/${id}/return-request/sync`);
  return { order: data.data, message: data.message };
}

export async function fetchCarrybeeCities() {
  const { data } = await api.get('/admin/orders/carrybee/cities');
  return data.data;
}

export async function fetchCarrybeeZones(cityId) {
  const { data } = await api.get(`/admin/orders/carrybee/cities/${cityId}/zones`);
  return data.data;
}

export async function fetchCarrybeeAreas(cityId, zoneId) {
  const { data } = await api.get(`/admin/orders/carrybee/cities/${cityId}/zones/${zoneId}/areas`);
  return data.data;
}

export async function fetchPickupStatus() {
  const { data } = await api.get('/admin/orders/pickup/status');
  return data.data;
}

export async function requestPickup(payload) {
  const { data } = await api.post('/admin/orders/pickup/request', payload);
  return { status: data.data, message: data.message };
}

/** Puts a fresh order into the cache and refreshes every list that shows it. */
export function applyOrderUpdate(queryClient, updated) {
  queryClient.setQueryData(orderKey(updated.id), updated);
  queryClient.invalidateQueries({ queryKey: ORDER_LIST_KEY });
  queryClient.invalidateQueries({ queryKey: ORDER_STATS_KEY });
  queryClient.invalidateQueries({ queryKey: courierOptionsKey(updated.id) });
}