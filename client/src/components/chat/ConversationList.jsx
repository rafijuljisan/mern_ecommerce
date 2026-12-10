import { BellOff, Users } from 'lucide-react';
import Avatar from '@/components/ui/Avatar';
import { formatListTime } from '@/lib/chat';
import { cn } from '@/lib/utils';

export default function ConversationList({ items, activeId, loading, onSelect }) {
  if (loading) return <p className="p-6 text-center text-sm text-slate-400">Loading conversations…</p>;
  if (!items.length) return <p className="p-6 text-center text-sm text-slate-400">No conversations yet. Start one with “New chat”.</p>;

  return (
    <ul className="divide-y divide-slate-100">
      {items.map((item) => (
        <li key={item.id}>
          <button
            type="button"
            onClick={() => onSelect(item.id)}
            className={cn('flex w-full items-center gap-3 px-4 py-3 text-left transition', item.id === activeId ? 'bg-primary-50' : 'hover:bg-slate-50')}
          >
            {item.is_group ? (
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-700">
                <Users className="size-4" aria-hidden="true" />
              </span>
            ) : (
              <Avatar name={item.name} />
            )}

            <span className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-2">
                <span className={cn('truncate text-sm text-slate-900', item.unread_count > 0 ? 'font-bold' : 'font-semibold')}>{item.name}</span>
                <span className="shrink-0 text-[11px] text-slate-400">{formatListTime(item.last_message_at)}</span>
              </span>
              <span className="mt-0.5 flex items-center justify-between gap-2">
                <span className={cn('truncate text-xs', item.unread_count > 0 ? 'font-medium text-slate-700' : 'text-slate-500')}>{item.preview}</span>
                <span className="flex shrink-0 items-center gap-1">
                  {item.is_muted && <BellOff className="size-3.5 text-slate-400" aria-label="Muted" />}
                  {item.unread_count > 0 && (
                    <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-primary-600 px-1.5 text-[11px] font-semibold leading-5 text-white">
                      {item.unread_count > 99 ? '99+' : item.unread_count}
                    </span>
                  )}
                </span>
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}