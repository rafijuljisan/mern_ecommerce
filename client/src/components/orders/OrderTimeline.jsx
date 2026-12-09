import { Card, CardHeader } from '@/components/ui/Card';
import { STATUS_BY_KEY } from '@/config/orders';
import { formatDateTime } from '@/lib/format';
import { statusStyle } from '@/lib/status';
import { cn } from '@/lib/utils';

export default function OrderTimeline({ history }) {
  // The API returns oldest first; show the latest change on top.
  const events = [...history].reverse();

  return (
    <Card className="pb-3">
      <CardHeader title="Timeline" subtitle="Every status change on this order" />

      {events.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-slate-400">No history yet.</p>
      ) : (
        <ol className="mt-4 px-5">
          {events.map((event, index) => {
            const color = STATUS_BY_KEY[event.status]?.color ?? 'gray';

            return (
              <li key={event.id} className="relative flex gap-3 pb-5 last:pb-1">
                {index < events.length - 1 && <span className="absolute left-[7px] top-4 h-full w-px bg-slate-200" aria-hidden="true" />}
                <span className={cn('relative mt-1 size-[15px] shrink-0 rounded-full ring-4 ring-white', statusStyle(color).bar)} aria-hidden="true" />

                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">{event.statusLabel}</p>
                  {event.note && <p className="mt-0.5 break-words text-sm text-slate-600">{event.note}</p>}
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {formatDateTime(event.createdAt)}
                    {event.user ? ` · ${event.user.name}` : ' · System'}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}