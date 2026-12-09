import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PackageCheck, RefreshCw, Undo2 } from 'lucide-react';
import { applyOrderUpdate, courierOptionsKey, fetchCourierOptions, requestReturn, syncCourier, syncReturn } from '@/api/courier';
import CourierBookingDialog from '@/components/orders/CourierBookingDialog';
import Button from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import Modal from '@/components/ui/Modal';
import { TextArea } from '@/components/ui/fields';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';
import { titleCase } from '@/lib/format';

function ReturnDialog({ order, open, onClose }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [reason, setReason] = useState('');

  const mutation = useMutation({
    mutationFn: () => requestReturn(order.id, reason.trim()),
    onSuccess: ({ order: updated, message }) => {
      applyOrderUpdate(queryClient, updated);
      toast.success(message);
      setReason('');
      onClose();
    },
    onError: (error) => toast.error(parseApiError(error, 'Return request failed.').message),
  });

  return (
    <Modal
      open={open}
      onClose={mutation.isPending ? () => {} : onClose}
      size="sm"
      title="Request a return"
      description="Steadfast will bring the parcel back before delivery."
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button variant="danger" size="sm" onClick={() => mutation.mutate()} loading={mutation.isPending}>
            Send return request
          </Button>
        </>
      }
    >
      <label htmlFor="return-reason" className="mb-1 block text-xs font-semibold text-slate-700">
        Reason (optional)
      </label>
      <TextArea id="return-reason" rows={3} maxLength={500} showCount value={reason} onChange={(event) => setReason(event.target.value)} />
    </Modal>
  );
}

/** Courier buttons for the order page: book, sync, return request. */
export default function CourierActions({ order }) {
  const { can } = useAuth();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [bookingOpen, setBookingOpen] = useState(false);
  const [returnOpen, setReturnOpen] = useState(false);

  const canEdit = can('orders.edit');
  const booked = Boolean(order.delivery.courier);

  const optionsQuery = useQuery({
    queryKey: courierOptionsKey(order.id),
    queryFn: () => fetchCourierOptions(order.id),
    enabled: booked && canEdit,
    staleTime: 60_000,
  });

  const syncMutation = useMutation({
    mutationFn: () => syncCourier(order.id),
    onSuccess: ({ order: updated, message }) => {
      applyOrderUpdate(queryClient, updated);
      toast.success(message);
    },
    onError: (error) => toast.error(parseApiError(error, 'Could not sync the courier status.').message),
  });

  const returnSyncMutation = useMutation({
    mutationFn: () => syncReturn(order.id),
    onSuccess: ({ order: updated, message }) => {
      applyOrderUpdate(queryClient, updated);
      toast.success(message);
    },
    onError: (error) => toast.error(parseApiError(error, 'Could not refresh the return request.').message),
  });

  if (!canEdit) return null;

  const canBook = !booked && !order.isDirectDelivery;
  const returnRequest = optionsQuery.data?.returnRequest ?? null;
  const canReturn = Boolean(optionsQuery.data?.canRequestReturn) && !returnRequest;

  if (!canBook && !booked) return null;

  return (
    <Card>
      <CardHeader title="Courier actions" />

      <div className="space-y-3 px-5 pb-5 pt-3">
        <div className="flex flex-wrap gap-2">
          {canBook && (
            <Button onClick={() => setBookingOpen(true)}>
              <PackageCheck className="size-4" aria-hidden="true" />
              Book courier
            </Button>
          )}

          {booked && (
            <Button variant="secondary" onClick={() => syncMutation.mutate()} loading={syncMutation.isPending}>
              <RefreshCw className="size-4" aria-hidden="true" />
              Sync status
            </Button>
          )}

          {canReturn && (
            <Button variant="secondary" onClick={() => setReturnOpen(true)}>
              <Undo2 className="size-4" aria-hidden="true" />
              Request return
            </Button>
          )}
        </div>

        {returnRequest && (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900">
            <div className="min-w-0">
              <p className="font-semibold">Return request #{returnRequest.id}: {titleCase(returnRequest.status)}</p>
              {returnRequest.reason && <p className="mt-0.5 truncate">{returnRequest.reason}</p>}
            </div>
            <Button variant="secondary" size="sm" onClick={() => returnSyncMutation.mutate()} loading={returnSyncMutation.isPending}>
              Refresh
            </Button>
          </div>
        )}
      </div>

      {canBook && <CourierBookingDialog order={order} open={bookingOpen} onClose={() => setBookingOpen(false)} />}
      <ReturnDialog order={order} open={returnOpen} onClose={() => setReturnOpen(false)} />
    </Card>
  );
}