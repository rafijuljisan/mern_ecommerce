import { useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  NOTIFICATIONS_COUNT_KEY,
  NOTIFICATIONS_LIST_KEY,
  clearNotifications,
  fetchNotifications,
  fetchUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/api/notifications';

export const NOTIFICATION_POLL_MS = 30_000;
const DROPDOWN_LIMIT = 10;

/**
 * All bell data in one place, so switching from polling to a live connection later only touches this file.
 * The cheap unread count is polled (paused while the tab is hidden, refreshed when it regains focus);
 * the list loads only while the dropdown is open.
 */
export function useNotifications({ open }) {
  const queryClient = useQueryClient();

  const countQuery = useQuery({
    queryKey: NOTIFICATIONS_COUNT_KEY,
    queryFn: fetchUnreadCount,
    refetchInterval: NOTIFICATION_POLL_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    staleTime: 10_000,
  });
  const unreadCount = countQuery.data ?? 0;

  const listQuery = useQuery({
    queryKey: NOTIFICATIONS_LIST_KEY,
    queryFn: () => fetchNotifications({ limit: DROPDOWN_LIMIT }),
    enabled: open,
    staleTime: 0,
  });
  const { refetch: refetchList } = listQuery;

  // A new notification arrived while the dropdown is open: refresh the list right away.
  const previousCount = useRef(unreadCount);
  useEffect(() => {
    if (open && unreadCount !== previousCount.current) refetchList();
    previousCount.current = unreadCount;
  }, [open, unreadCount, refetchList]);

  const applyCount = (count) => {
    queryClient.setQueryData(NOTIFICATIONS_COUNT_KEY, count);
    queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_LIST_KEY });
  };

  const markRead = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: (result) => applyCount(result.unreadCount),
  });
  const markAllRead = useMutation({ mutationFn: markAllNotificationsRead, onSuccess: applyCount });
  const clearAll = useMutation({ mutationFn: clearNotifications, onSuccess: applyCount });

  return {
    unreadCount,
    items: listQuery.data?.items ?? [],
    isLoading: listQuery.isLoading,
    isError: listQuery.isError,
    refetch: refetchList,
    markRead,
    markAllRead,
    clearAll,
  };
}