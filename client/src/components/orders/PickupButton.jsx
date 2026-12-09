import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Truck } from 'lucide-react';
import { PICKUP_KEY, fetchPickupStatus, requestPickup } from '@/api/courier';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import { Field, TextArea, TextInput } from '@/components/ui/fields';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';

const STATE_TEXT = {
  idle: 'No Steadfast parcels are waiting for pickup.',
  requested: 'A pickup was requested in the last 24 hours.',
  needed: 'Parcels are waiting and no pickup was requested in the last 24 hours.',
};

/** "Request pickup" button + dialog for Steadfast. Renders nothing without orders.edit. */
export default function PickupButton() {
  const { can } = useAuth();
  const queryClient = useQueryClient();
  const toast = useToast();

  const [open, setOpen] = useState(false);
  const [quantity, setQuantity] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');

  const statusQuery = useQuery({ queryKey: PICKUP_KEY, queryFn: fetchPickupStatus, enabled: open, staleTime: 0 });
  const status = statusQuery.data;

  useEffect(() => {
    if (!open) return;
    setNote('');
    setErrors({});
    setFormError('');
  }, [open]);

  useEffect(() => {
    if (open && status) setQuantity(status.prefillQty ? String(status.prefillQty) : '');
  }, [open, status]);

  const mutation = useMutation({
    mutationFn: () => requestPickup({ quantity: quantity ? Number(quantity) : undefined, note: note.trim() || undefined }),
    onSuccess: ({ status: next, message }) => {
      queryClient.setQueryData(PICKUP_KEY, next);
      toast.success(message);
      setOpen(false);
    },
    onError: (error) => {
      const parsed = parseApiError(error, 'Pickup request failed.');
      setErrors(parsed.fieldErrors);
      setFormError(Object.keys(parsed.fieldErrors).length === 0 ? parsed.message : '');
    },
  });

  if (!can('orders.edit')) return null;

  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        <Truck className="size-4" aria-hidden="true" />
        Request pickup
      </Button>

      <Modal
        open={open}
        onClose={mutation.isPending ? () => {} : () => setOpen(false)}
        size="sm"
        title="Request a Steadfast pickup"
        description={status?.summary || undefined}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setOpen(false)} disabled={mutation.isPending}>
              Cancel
            </Button>
            <Button size="sm" onClick={() => mutation.mutate()} loading={mutation.isPending} disabled={!status?.configured}>
              Request pickup
            </Button>
          </>
        }
      >
        {statusQuery.isPending && <p className="py-6 text-center text-sm text-slate-500">Loading…</p>}

        {statusQuery.isError && <Alert variant="error">{parseApiError(statusQuery.error, 'Could not load the pickup status.').message}</Alert>}

        {status && (
          <div className="space-y-4">
            {formError && <Alert variant="error">{formError}</Alert>}

            {!status.configured && (
              <Alert variant="error">Pickup details are missing or invalid. Fix them in Settings → Courier → Steadfast → Pickup Request.</Alert>
            )}

            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs text-slate-700">
              <p className="font-semibold">{STATE_TEXT[status.state]}</p>
              <p className="mt-1">Waiting parcels: {status.waiting}</p>
              {status.lastRequestedAt && <p>Last request: {formatDateTime(status.lastRequestedAt)}</p>}
            </div>

            <Field label="Estimated parcels" htmlFor="pickup-qty" error={errors.quantity}>
              <TextInput
                id="pickup-qty"
                type="number"
                min={1}
                max={9999}
                value={quantity}
                error={errors.quantity}
                onChange={(event) => setQuantity(event.target.value)}
              />
            </Field>

            <Field label="Note for the rider (optional)" htmlFor="pickup-note" error={errors.note}>
              <TextArea id="pickup-note" rows={2} maxLength={500} value={note} error={errors.note} onChange={(event) => setNote(event.target.value)} />
            </Field>
          </div>
        )}
      </Modal>
    </>
  );
}