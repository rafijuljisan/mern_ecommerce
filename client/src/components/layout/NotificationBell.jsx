import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import { iconForNotification, targetForNotification } from '@/config/notifications';
import PushPrompt from '@/components/layout/PushPrompt';
import { useNotifications } from '@/hooks/useNotifications';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { parseApiError } from '@/lib/errors';
import { formatMoney, timeAgo } from '@/lib/format';
import { cn } from '@/lib/utils';

const ago = (iso) => {
  const value = timeAgo(iso);
  return value === 'now' ? 'Just now' : `${value} ago`;
};

function NotificationRow({ notification, onSelect }) {
  const Icon = iconForNotification(notification);

  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(notification)}
        className={cn(
          'flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-slate-50',
          notification.isRead && 'opacity-60'
        )}
      >
        <span
          className={cn(
            'flex size-8 shrink-0 items-center justify-center rounded-full',
            notification.isRead ? 'bg-slate-100 text-slate-400' : 'bg-primary-50 text-primary-600'
          )}
        >
          <Icon className="size-4" aria-hidden="true" />
        </span>

        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium leading-snug text-slate-900">{notification.message}</span>
          {notification.excerpt && (
            <span className="mt-1 line-clamp-2 block break-words text-xs text-slate-500">{notification.excerpt}</span>
          )}
          {notification.total !== null && (
            <span className="mt-1 block text-xs font-bold text-primary-600">{formatMoney(notification.total)}</span>
          )}
          <span className="mt-1.5 block text-[11px] font-medium text-slate-400">{ago(notification.createdAt)}</span>
        </span>

        {!notification.isRead && (
          <span className="mt-2 size-2 shrink-0 rounded-full bg-primary-500" role="img" aria-label="Unread" />
        )}
      </button>
    </li>
  );
}

export default function NotificationBell() {
  const navigate = useNavigate();
  const containerRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [actionError, setActionError] = useState('');

  const { unreadCount, items, isLoading, isError, refetch, markRead, markAllRead, clearAll } = useNotifications({ open });
  const push = usePushNotifications();

  useEffect(() => {
    if (!open) return undefined;

    const onPointerDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const busy = markAllRead.isPending || clearAll.isPending;
  const onError = (error) => setActionError(parseApiError(error).message);

  const toggle = () => {
    setActionError('');
    setOpen((value) => !value);
  };

  const handleSelect = (notification) => {
    const target = targetForNotification(notification);

    // Marking read never blocks navigation, and a failure there must not strand the person on this screen.
    if (!notification.isRead) markRead.mutate(notification.id, { onError });

    if (target) {
      setOpen(false);
      navigate(target);
    }
  };

  const handleMarkAll = () => {
    setActionError('');
    markAllRead.mutate(undefined, { onError });
  };

  const handleClear = () => {
    setActionError('');
    clearAll.mutate(undefined, { onError });
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="relative rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
      >
        <Bell className="size-5" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white shadow-sm">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="fixed inset-x-2 top-14 z-50 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96"
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/60 px-4 py-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Notifications</h3>
              {unreadCount > 0 && <p className="mt-0.5 text-xs text-slate-500">{unreadCount} unread</p>}
            </div>

            <div className="flex items-center gap-3">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAll}
                  disabled={busy}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 transition hover:text-primary-800 disabled:opacity-50"
                >
                  <CheckCheck className="size-3.5" aria-hidden="true" />
                  Mark all read
                </button>
              )}
              {items.length > 0 && (
                <button
                  type="button"
                  onClick={handleClear}
                  disabled={busy}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-red-500 transition hover:text-red-700 disabled:opacity-50"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                  Clear all
                </button>
              )}
            </div>
          </div>

          <PushPrompt push={push} />

          {actionError && <p className="border-b border-red-100 bg-red-50 px-4 py-2 text-xs text-red-700">{actionError}</p>}

          <div className="max-h-[22rem] overflow-y-auto">
            {isLoading && items.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-slate-500">Loading…</p>
            ) : isError && items.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <p className="text-sm text-slate-600">Couldn’t load notifications.</p>
                <button
                  type="button"
                  onClick={() => refetch()}
                  className="mt-2 text-sm font-semibold text-primary-600 hover:text-primary-800"
                >
                  Try again
                </button>
              </div>
            ) : items.length === 0 ? (
              <div className="px-4 py-12 text-center">
                <span className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-slate-50 text-slate-300">
                  <Bell className="size-6" aria-hidden="true" />
                </span>
                <p className="text-sm font-medium text-slate-900">All caught up!</p>
                <p className="mt-1 text-xs text-slate-500">You have no notifications.</p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {items.map((notification) => (
                  <NotificationRow key={notification.id} notification={notification} onSelect={handleSelect} />
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}