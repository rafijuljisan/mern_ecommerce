import { api } from '@/lib/api';

export const NOTIFICATIONS_KEY = ['admin', 'notifications'];
export const NOTIFICATIONS_COUNT_KEY = [...NOTIFICATIONS_KEY, 'count'];
export const NOTIFICATIONS_LIST_KEY = [...NOTIFICATIONS_KEY, 'list'];

/** Resolves { items, meta: { page, limit, total, totalPages, unreadCount } }. */
export async function fetchNotifications(params) {
  const { data } = await api.get('/admin/notifications', { params });
  return { items: data.data, meta: data.meta };
}

/** Resolves the number of unread entries (what the bell polls). */
export async function fetchUnreadCount() {
  const { data } = await api.get('/admin/notifications/unread-count');
  return data.data.unreadCount;
}

/** Resolves { item, unreadCount }. */
export async function markNotificationRead(id) {
  const { data } = await api.patch(`/admin/notifications/${id}/read`);
  return data.data;
}

/** Resolves the new unread count (0). */
export async function markAllNotificationsRead() {
  const { data } = await api.post('/admin/notifications/read-all');
  return data.data.unreadCount;
}

/** Deletes every entry of the signed-in admin. Resolves the new unread count (0). */
export async function clearNotifications() {
  const { data } = await api.delete('/admin/notifications');
  return data.data.unreadCount;
}