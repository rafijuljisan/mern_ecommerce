import { Card, CardHeader } from '@/components/ui/Card';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

/** Messages the courier sent about the parcel, newest first. Renders nothing when there is no courier. */
export default function TrackingTimeline({ order }) {
  const events = order.trackingEvents ?? [];
  if (!order.delivery.courier && events.length === 0) return null;

  return (
    <Card className="pb-3">
      <CardHeader title="Courier tracking" subtitle={order.delivery.courier ? `Updates from ${order.delivery.courier}` : undefined} />

      {events.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-slate-400">No tracking updates yet.</p>
      ) : (
        <ol className="mt-4 px-5">
          {events.map((event, index) => (
            <li key={event.id} className="relative flex gap-3 pb-5 last:pb-1">
              {index < events.length - 1 && <span className="absolute left-[7px] top-4 h-full w-px bg-slate-200" aria-hidden="true" />}
              <span
                className={cn('relative mt-1 size-[15px] shrink-0 rounded-full ring-4 ring-white', event.isRiderNote ? 'bg-slate-300' : 'bg-primary-500')}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className={cn('break-words text-sm', event.isRiderNote ? 'italic text-slate-600' : 'font-semibold text-slate-900')}>{event.message}</p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  {formatDateTime(event.eventAt)}
                  {event.statusLabel ? ` · moves order to ${event.statusLabel}` : ''}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}