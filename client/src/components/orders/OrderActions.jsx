import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Ban, CalendarX2, CreditCard, Hand, Package, Pencil, Route, Truck, Undo2 } from 'lucide-react';
import {
  TRAFFIC_SOURCES_KEY,
  cancelCarrybeeParcel,
  fetchTrafficSources,
  markDirectDelivery,
  releaseHold,
  releaseSchedule,
  revertDirectDelivery,
  updatePaymentStatus,
  updateTrafficSource,
} from '@/api/orderActions';
import EditCustomerDialog from '@/components/orders/EditCustomerDialog';
import EditItemsDialog from '@/components/orders/EditItemsDialog';
import TrackingDialog from '@/components/orders/TrackingDialog';
import Button from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import Modal from '@/components/ui/Modal';
import { SelectInput, TextArea } from '@/components/ui/fields';
import { CARRYBEE_CANCELLABLE_STATUSES, CARRYBEE_FINAL_COURIER_STATUSES, EDITABLE_ITEM_STATUSES } from '@/config/orders';
import { useAuth } from '@/hooks/useAuth';
import { useOrderAction } from '@/hooks/useOrderAction';

const PAYMENT_OPTIONS = [
  { value: 'unpaid', label: 'Unpaid' },
  { value: 'paid', label: 'Paid' },
  { value: 'refunded', label: 'Refunded' },
];

const normalizeCourierStatus = (status) => String(status ?? '').trim().toLowerCase().replace(/[\s_]+/g, '-');

/** A small dialog with one optional / required text box. */
function NoteDialog({ open, title, description, label, confirmLabel, danger = false, maxLength, loading, onSubmit, onClose }) {
  const [text, setText] = useState('');

  return (
    <Modal
      open={open}
      onClose={loading ? () => {} : onClose}
      size="sm"
      title={title}
      description={description}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} size="sm" loading={loading} onClick={() => onSubmit(text.trim())}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <label htmlFor="note-dialog-text" className="mb-1 block text-xs font-semibold text-slate-700">
        {label}
      </label>
      <TextArea id="note-dialog-text" rows={3} maxLength={maxLength} showCount value={text} onChange={(event) => setText(event.target.value)} />
    </Modal>
  );
}

/** Edit / status helper actions for the order page. Renders nothing without orders.edit. */
export default function OrderActions({ order }) {
  const { can } = useAuth();
  const canEdit = can('orders.edit');

  const [customerOpen, setCustomerOpen] = useState(false);
  const [itemsOpen, setItemsOpen] = useState(false);
  const [trackingOpen, setTrackingOpen] = useState(false);
  const [directOpen, setDirectOpen] = useState(false);
  const [carrybeeOpen, setCarrybeeOpen] = useState(false);

  const sourcesQuery = useQuery({ queryKey: TRAFFIC_SOURCES_KEY, queryFn: fetchTrafficSources, enabled: canEdit, staleTime: 10 * 60_000 });

  const payment = useOrderAction((status) => updatePaymentStatus(order.id, status), { fallback: 'Could not update the payment status.' });
  const source = useOrderAction((value) => updateTrafficSource(order.id, value), { fallback: 'Could not update the order source.' });
  const holdRelease = useOrderAction(() => releaseHold(order.id), { fallback: 'Could not release the hold.' });
  const scheduleRelease = useOrderAction(() => releaseSchedule(order.id), { fallback: 'Could not release the schedule.' });
  const directUndo = useOrderAction(() => revertDirectDelivery(order.id), { fallback: 'Could not undo direct delivery.' });
  const direct = useOrderAction((note) => markDirectDelivery(order.id, note), {
    fallback: 'Could not set direct delivery.',
    onDone: () => setDirectOpen(false),
  });
  const carrybeeCancel = useOrderAction((reason) => cancelCarrybeeParcel(order.id, reason), {
    fallback: 'Could not cancel the Carrybee parcel.',
    onDone: () => setCarrybeeOpen(false),
  });

  if (!canEdit) return null;

  const { delivery } = order;
  const canEditItems = !delivery.courier && EDITABLE_ITEM_STATUSES.includes(order.status);
  const canSetDirect = !delivery.courier && !order.isDirectDelivery && ['pending', 'processing'].includes(order.status);
  const canUndoDirect = order.isDirectDelivery && order.status === 'processing';
  const canCancelCarrybee =
    delivery.courier === 'carrybee' &&
    Boolean(delivery.consignmentId) &&
    CARRYBEE_CANCELLABLE_STATUSES.includes(order.status) &&
    !CARRYBEE_FINAL_COURIER_STATUSES.includes(normalizeCourierStatus(delivery.courierStatus));

  return (
    <Card>
      <CardHeader title="Order actions" />

      <div className="space-y-4 px-5 pb-5 pt-3">
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => setCustomerOpen(true)}>
            <Pencil className="size-4" aria-hidden="true" />
            Edit customer
          </Button>

          <Button variant="secondary" size="sm" onClick={() => setItemsOpen(true)} disabled={!canEditItems} title={canEditItems ? undefined : 'Items cannot be edited once a courier is booked or the order has moved on.'}>
            <Package className="size-4" aria-hidden="true" />
            Edit items
          </Button>

          <Button variant="secondary" size="sm" onClick={() => setTrackingOpen(true)}>
            <Route className="size-4" aria-hidden="true" />
            Tracking
          </Button>

          {canSetDirect && (
            <Button variant="secondary" size="sm" onClick={() => setDirectOpen(true)}>
              <Truck className="size-4" aria-hidden="true" />
              Direct delivery
            </Button>
          )}

          {canUndoDirect && (
            <Button variant="secondary" size="sm" onClick={() => directUndo.mutate()} loading={directUndo.isPending}>
              <Undo2 className="size-4" aria-hidden="true" />
              Undo direct delivery
            </Button>
          )}

          {order.status === 'on_hold' && (
            <Button variant="secondary" size="sm" onClick={() => holdRelease.mutate()} loading={holdRelease.isPending}>
              <Hand className="size-4" aria-hidden="true" />
              Release hold
            </Button>
          )}

          {order.status === 'scheduled' && (
            <Button variant="secondary" size="sm" onClick={() => scheduleRelease.mutate()} loading={scheduleRelease.isPending}>
              <CalendarX2 className="size-4" aria-hidden="true" />
              Release schedule
            </Button>
          )}

          {canCancelCarrybee && (
            <Button variant="danger" size="sm" onClick={() => setCarrybeeOpen(true)}>
              <Ban className="size-4" aria-hidden="true" />
              Cancel Carrybee parcel
            </Button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="oa-payment" className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <CreditCard className="size-3.5" aria-hidden="true" /> Payment status
            </label>
            <SelectInput
              id="oa-payment"
              size="sm"
              value={order.paymentStatus}
              disabled={payment.isPending}
              onChange={(event) => event.target.value !== order.paymentStatus && payment.mutate(event.target.value)}
              options={PAYMENT_OPTIONS}
            />
          </div>

          <div>
            <label htmlFor="oa-source" className="mb-1 block text-xs font-semibold text-slate-700">
              Order source
            </label>
            <SelectInput
              id="oa-source"
              size="sm"
              value={order.attribution.trafficSource ?? ''}
              disabled={source.isPending || !sourcesQuery.data}
              onChange={(event) => event.target.value && event.target.value !== order.attribution.trafficSource && source.mutate(event.target.value)}
            >
              {!order.attribution.trafficSource && <option value="">Unknown</option>}
              {(sourcesQuery.data ?? []).map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </SelectInput>
          </div>
        </div>
      </div>

      <EditCustomerDialog order={order} open={customerOpen} onClose={() => setCustomerOpen(false)} />
      {canEditItems && <EditItemsDialog order={order} open={itemsOpen} onClose={() => setItemsOpen(false)} />}
      <TrackingDialog order={order} open={trackingOpen} onClose={() => setTrackingOpen(false)} />

      <NoteDialog
        key={`direct-${directOpen}`}
        open={directOpen}
        title="Deliver with our own team"
        description="The order moves to Processing. Mark it Shipped / Delivered yourself when ready."
        label="Delivery note (optional)"
        confirmLabel="Set direct delivery"
        maxLength={200}
        loading={direct.isPending}
        onSubmit={(note) => direct.mutate(note)}
        onClose={() => setDirectOpen(false)}
      />

      <NoteDialog
        key={`carrybee-${carrybeeOpen}`}
        open={carrybeeOpen}
        title="Cancel the Carrybee parcel"
        description="The parcel is cancelled at Carrybee and the order goes back to Pending."
        label="Reason (optional)"
        confirmLabel="Cancel parcel"
        danger
        maxLength={200}
        loading={carrybeeCancel.isPending}
        onSubmit={(reason) => carrybeeCancel.mutate(reason)}
        onClose={() => setCarrybeeOpen(false)}
      />
    </Card>
  );
}