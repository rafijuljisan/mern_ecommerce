import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Info } from 'lucide-react';
import { ORDER_LIST_KEY, ORDER_STATS_KEY, changeOrderStatus, orderKey } from '@/api/orders';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import { CONFIRMABLE_FROM, ORDER_STATUSES } from '@/config/orders';
import { useToast } from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';
import { statusStyle } from '@/lib/status';
import { cn } from '@/lib/utils';

const fieldClass =
  'block w-full rounded-lg border bg-white px-3 text-sm text-slate-900 transition placeholder:text-slate-400 focus:outline-none focus:ring-4';
const tone = (error) =>
  error ? 'border-red-400 focus:border-red-500 focus:ring-red-500/15' : 'border-slate-300 focus:border-primary-500 focus:ring-primary-500/15';

export default function StatusChangeDialog({ order, open, onClose }) {
  const queryClient = useQueryClient();
  const toast = useToast();

  const [status, setStatus] = useState('');
  const [reason, setReason] = useState('');
  const [shipAfter, setShipAfter] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!open) return;
    setStatus('');
    setReason('');
    setShipAfter('');
    setNote('');
    setErrors({});
    setFormError('');
  }, [open]);

  const mutation = useMutation({
    mutationFn: (payload) => changeOrderStatus(order.id, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(orderKey(order.id), updated);
      queryClient.invalidateQueries({ queryKey: ORDER_LIST_KEY });
      queryClient.invalidateQueries({ queryKey: ORDER_STATS_KEY });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
      toast.success(`Order #${updated.orderNumber} is now ${updated.statusLabel}.`);
      onClose();
    },
    onError: (error) => {
      const parsed = parseApiError(error, 'Could not change the status.');
      setErrors(parsed.fieldErrors);
      setFormError(Object.keys(parsed.fieldErrors).length === 0 ? parsed.message : '');
    },
  });

  const willConfirm = status === 'processing' && !order.confirmation?.at && CONFIRMABLE_FROM.includes(order.status);

  const submit = (event) => {
    event.preventDefault();
    setFormError('');

    const found = {};
    if (!status) found.status = 'Choose the new status.';
    if (status === 'cancelled' && !reason.trim()) found.reason = 'A cancel reason is required.';
    if (status === 'scheduled') {
      if (!shipAfter) found.shipAfter = 'Choose when to ship this order.';
      else if (new Date(shipAfter) <= new Date()) found.shipAfter = 'The ship date must be in the future.';
    }

    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const payload = { status };
    if (reason.trim() && (status === 'cancelled' || status === 'on_hold')) payload.reason = reason.trim();
    if (status === 'scheduled') payload.shipAfter = new Date(shipAfter).toISOString();
    if (note.trim()) payload.note = note.trim();

    mutation.mutate(payload);
  };

  return (
    <Modal
      open={open}
      onClose={mutation.isPending ? () => {} : onClose}
      title="Change order status"
      description={`Order #${order.orderNumber} is currently ${order.statusLabel}.`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="status-form" loading={mutation.isPending} variant={status === 'cancelled' ? 'danger' : 'primary'}>
            {mutation.isPending ? 'Saving…' : 'Update status'}
          </Button>
        </>
      }
    >
      <form id="status-form" onSubmit={submit} noValidate className="space-y-4">
        {formError && <Alert variant="error">{formError}</Alert>}

        <fieldset>
          <legend className="mb-2 text-xs font-semibold text-slate-600">New status</legend>
          <div className="grid grid-cols-2 gap-2">
            {ORDER_STATUSES.filter((item) => item.key !== order.status).map((item) => {
              const selected = status === item.key;

              return (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setStatus(item.key);
                    setErrors({});
                  }}
                  className={cn(
                    'flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm font-medium transition',
                    selected ? 'border-primary-600 bg-primary-50 text-primary-800' : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                  )}
                >
                  <span className={cn('size-2 shrink-0 rounded-full', statusStyle(item.color).bar)} aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
          {errors.status && <p className="mt-1.5 text-xs font-medium text-red-600">{errors.status}</p>}
        </fieldset>

        {willConfirm && (
          <div className="flex items-start gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2.5 text-xs font-medium text-sky-800">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <span>You will be recorded as the person who confirmed this order, and an internal note is added.</span>
          </div>
        )}

        {(status === 'cancelled' || status === 'on_hold') && (
          <div>
            <label htmlFor="status-reason" className="mb-1.5 block text-xs font-semibold text-slate-600">
              {status === 'cancelled' ? 'Cancel reason (required)' : 'Hold reason (optional)'}
            </label>
            <input
              id="status-reason"
              type="text"
              maxLength={255}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder={status === 'cancelled' ? 'e.g. Customer did not pick up the phone' : 'e.g. Waiting for stock'}
              className={cn(fieldClass, 'h-10', tone(errors.reason))}
            />
            {errors.reason && <p className="mt-1.5 text-xs font-medium text-red-600">{errors.reason}</p>}
          </div>
        )}

        {status === 'scheduled' && (
          <div>
            <label htmlFor="status-ship-after" className="mb-1.5 block text-xs font-semibold text-slate-600">
              Ship on (required)
            </label>
            <input
              id="status-ship-after"
              type="datetime-local"
              value={shipAfter}
              onChange={(event) => setShipAfter(event.target.value)}
              className={cn(fieldClass, 'h-10', tone(errors.shipAfter))}
            />
            {errors.shipAfter && <p className="mt-1.5 text-xs font-medium text-red-600">{errors.shipAfter}</p>}
          </div>
        )}

        <div>
          <label htmlFor="status-note" className="mb-1.5 block text-xs font-semibold text-slate-600">
            Timeline note (optional)
          </label>
          <textarea
            id="status-note"
            rows={2}
            maxLength={255}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Shown in this order's timeline"
            className={cn(fieldClass, 'resize-none py-2.5', tone(errors.note))}
          />
          {errors.note && <p className="mt-1.5 text-xs font-medium text-red-600">{errors.note}</p>}
        </div>
      </form>
    </Modal>
  );
}