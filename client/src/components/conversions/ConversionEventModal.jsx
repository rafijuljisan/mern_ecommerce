import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { CONVERSION_EVENTS_KEY, fetchConversionEvent } from '@/api/conversionEvents';
import { PlatformBadge, StatusBadge } from '@/components/conversions/EventBadges';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import { isResendable } from '@/config/conversionEvents';
import { parseApiError } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';

function Fact({ label, children }) {
  return (
    <div className="rounded-xl bg-slate-50 px-3.5 py-2.5">
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
      <div className="mt-0.5 break-words text-sm font-semibold text-slate-900">{children}</div>
    </div>
  );
}

function Payload({ title, value, className }) {
  return (
    <div>
      <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">{title}</h4>
      <pre className={`overflow-x-auto rounded-xl bg-slate-900 p-3.5 text-[11px] leading-relaxed ${className}`}>
        {JSON.stringify(value, null, 2)}
      </pre>
    </div>
  );
}

/** `onClose` must be a stable callback (the modal re-binds its Esc handler when it changes). */
export default function ConversionEventModal({ eventId, onClose, onResend, resending = false }) {
  const query = useQuery({
    queryKey: [...CONVERSION_EVENTS_KEY, 'detail', eventId],
    queryFn: () => fetchConversionEvent(eventId),
    enabled: Boolean(eventId),
    refetchInterval: (current) => (current.state.data?.status === 'pending' ? 4000 : false),
  });

  const event = query.data;

  return (
    <Modal
      open={Boolean(eventId)}
      onClose={onClose}
      size="lg"
      title={event ? event.eventName : 'Tracking event'}
      description={event ? <span className="break-all font-mono text-xs">{event.eventId}</span> : undefined}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
          {event && isResendable(event) && (
            <Button size="sm" loading={resending} onClick={() => onResend([event.id])}>
              Re-queue this event
            </Button>
          )}
        </>
      }
    >
      {query.isPending ? (
        <p className="py-10 text-center text-sm text-slate-500">Loading…</p>
      ) : query.isError ? (
        <Alert variant="error">{parseApiError(query.error, 'Could not load this event.').message}</Alert>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={event.status} />
            <PlatformBadge platform={event.platform} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Fact label="Attempts">{event.attempts}</Fact>
            <Fact label="HTTP status">{event.httpStatus ?? '—'}</Fact>
            <Fact label="Created">{formatDateTime(event.createdAt)}</Fact>
            <Fact label="Pixel ID">{event.pixelId ?? '—'}</Fact>
            <Fact label="Order">
              {event.order ? (
                <Link
                  to={`/orders/${event.order.id}`}
                  onClick={onClose}
                  className="text-primary-600 hover:text-primary-700"
                >
                  #{event.order.orderNumber ?? event.order.numericId}
                </Link>
              ) : (
                '—'
              )}
            </Fact>
          </div>

          {event.errorMessage && (
            <Alert variant="error">
              <span className="mb-1 block text-xs font-bold uppercase tracking-wide">Error</span>
              {event.errorMessage}
            </Alert>
          )}

          <Payload title="Request payload" value={event.requestPayload} className="text-green-400" />
          {event.responsePayload && <Payload title="Response payload" value={event.responsePayload} className="text-sky-300" />}
        </div>
      )}
    </Modal>
  );
}