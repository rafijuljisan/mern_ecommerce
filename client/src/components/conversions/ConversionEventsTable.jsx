import { Link } from 'react-router-dom';
import { Eye } from 'lucide-react';
import { PlatformBadge, StatusBadge } from '@/components/conversions/EventBadges';
import { SkeletonRows, Th } from '@/components/ui/TableParts';
import { isResendable } from '@/config/conversionEvents';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

const checkboxClass = 'size-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500 disabled:opacity-40';

export default function ConversionEventsTable({
  events,
  loading = false,
  dimmed = false,
  selected,
  onToggle,
  onToggleAll,
  onView,
}) {
  const resendable = events.filter(isResendable);
  const allSelected = resendable.length > 0 && resendable.every((event) => selected.has(event.id));

  return (
    <div className="overflow-x-auto">
      <table className={cn('min-w-full divide-y divide-slate-200 text-sm transition-opacity', dimmed && 'opacity-60')}>
        <thead className="bg-slate-50">
          <tr>
            <Th className="w-10">
              <input
                type="checkbox"
                aria-label="Select all events on this page that can be re-queued"
                checked={allSelected}
                disabled={resendable.length === 0}
                onChange={onToggleAll}
                className={checkboxClass}
              />
            </Th>
            <Th>Event</Th>
            <Th>Order</Th>
            <Th>Status</Th>
            <Th align="center">Attempts</Th>
            <Th>Created</Th>
            <Th />
          </tr>
        </thead>

        <tbody className="divide-y divide-slate-100">
          {loading ? (
            <SkeletonRows columns={7} />
          ) : (
            events.map((event) => (
              <tr
                key={event.id}
                className={cn('align-middle hover:bg-slate-50/60', selected.has(event.id) && 'bg-primary-50/40')}
              >
                <td className="px-3 py-2.5">
                  <input
                    type="checkbox"
                    aria-label={`Select ${event.eventName} event`}
                    checked={selected.has(event.id)}
                    disabled={!isResendable(event)}
                    onChange={() => onToggle(event.id)}
                    className={checkboxClass}
                  />
                </td>

                <td className="px-3 py-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onView(event)}
                      className="text-sm font-bold text-slate-900 transition hover:text-primary-600"
                    >
                      {event.eventName}
                    </button>
                    <PlatformBadge platform={event.platform} />
                  </div>
                  <p className="mt-0.5 max-w-[16rem] truncate font-mono text-xs text-slate-400" title={event.eventId}>
                    {event.eventId}
                  </p>
                </td>

                <td className="px-3 py-2.5">
                  {event.order ? (
                    <>
                      <Link to={`/orders/${event.order.id}`} className="font-semibold text-primary-600 hover:text-primary-700">
                        #{event.order.orderNumber ?? event.order.numericId}
                      </Link>
                      {event.order.customerName && <p className="text-xs text-slate-500">{event.order.customerName}</p>}
                    </>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </td>

                <td className="px-3 py-2.5">
                  <StatusBadge status={event.status} />
                  {event.status === 'failed' && event.errorMessage && (
                    <p className="mt-1 max-w-[18rem] truncate text-xs text-red-600" title={event.errorMessage}>
                      {event.errorMessage}
                    </p>
                  )}
                </td>

                <td className="px-3 py-2.5 text-center text-slate-600">{event.attempts}</td>

                <td className="whitespace-nowrap px-3 py-2.5 text-xs text-slate-500">{formatDateTime(event.createdAt)}</td>

                <td className="px-3 py-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => onView(event)}
                    aria-label={`View ${event.eventName} event`}
                    className="rounded p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-primary-600"
                  >
                    <Eye className="size-4" aria-hidden="true" />
                  </button>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}