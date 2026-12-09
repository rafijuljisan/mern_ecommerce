import { useState } from 'react';
import { Ban, CheckCircle2, FlagOff, RefreshCw, Send, ShieldAlert, ShieldCheck, ShieldQuestion } from 'lucide-react';
import {
  cancelAndFlag,
  checkFraud,
  clearFlag,
  confirmPurchase,
  markFraud,
  markSafe,
  recheckSteadfast,
  resendPurchase,
} from '@/api/orderFraud';
import Button from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import Modal from '@/components/ui/Modal';
import { TextInput } from '@/components/ui/fields';
import { useAuth } from '@/hooks/useAuth';
import { useOrderAction } from '@/hooks/useOrderAction';
import { formatDateTime } from '@/lib/format';

/** Fraud checks and the Meta / TikTok purchase event. Renders nothing without orders.edit. */
export default function FraudActions({ order }) {
  const { can } = useAuth();
  const [dialog, setDialog] = useState(null); // 'fraud' | 'cancel' | 'confirm' | 'resend'
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');

  const close = () => {
    setDialog(null);
    setReason('');
    setReasonError('');
  };

  const check = useOrderAction(() => checkFraud(order.id), { fallback: 'Fraud check failed.' });
  const steadfast = useOrderAction(() => recheckSteadfast(order.id), { fallback: 'Steadfast history check failed.' });
  const safe = useOrderAction(() => markSafe(order.id), { fallback: 'Could not mark the order safe.' });
  const unflag = useOrderAction(() => clearFlag(order.id), { fallback: 'Could not clear the flag.' });
  const fraud = useOrderAction(() => markFraud(order.id), { fallback: 'Could not mark the order as fraud.', onDone: close });
  const cancelFlag = useOrderAction((text) => cancelAndFlag(order.id, text), { fallback: 'Could not cancel the order.', onDone: close });
  const confirm = useOrderAction(() => confirmPurchase(order.id), { fallback: 'Purchase event failed.', onDone: close });
  const resend = useOrderAction(() => resendPurchase(order.id), { fallback: 'Purchase event failed.', onDone: close });

  if (!can('orders.edit')) return null;

  const sent = order.metaPurchase.sentAt;
  const canCancel = !['cancelled', 'lost'].includes(order.status);

  const submitCancel = (event) => {
    event.preventDefault();
    if (reason.trim().length < 3) return setReasonError('A cancel reason of at least 3 characters is required.');

    setReasonError('');
    return cancelFlag.mutate(reason.trim());
  };

  return (
    <Card>
      <CardHeader title="Fraud & purchase tools" />

      <div className="space-y-4 px-5 pb-5 pt-3">
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => check.mutate()} loading={check.isPending}>
            <ShieldQuestion className="size-4" aria-hidden="true" />
            Run fraud check
          </Button>
          <Button variant="secondary" size="sm" onClick={() => steadfast.mutate()} loading={steadfast.isPending}>
            <RefreshCw className="size-4" aria-hidden="true" />
            Re-check Steadfast
          </Button>
          {order.fraud.status !== 'safe' && (
            <Button variant="secondary" size="sm" onClick={() => safe.mutate()} loading={safe.isPending}>
              <ShieldCheck className="size-4" aria-hidden="true" />
              Mark safe
            </Button>
          )}
          {order.isFlagged && (
            <Button variant="secondary" size="sm" onClick={() => unflag.mutate()} loading={unflag.isPending}>
              <FlagOff className="size-4" aria-hidden="true" />
              Clear flag
            </Button>
          )}
          <Button variant="danger" size="sm" onClick={() => setDialog('fraud')}>
            <ShieldAlert className="size-4" aria-hidden="true" />
            Mark fraud
          </Button>
          {canCancel && (
            <Button variant="danger" size="sm" onClick={() => setDialog('cancel')}>
              <Ban className="size-4" aria-hidden="true" />
              Cancel &amp; flag fraud
            </Button>
          )}
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <CheckCircle2 className={sent ? 'size-4 text-emerald-500' : 'size-4 text-slate-300'} aria-hidden="true" />
            Meta / TikTok purchase event
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {sent
              ? `Sent ${formatDateTime(sent)}${order.metaPurchase.confirmedBy ? ` by ${order.metaPurchase.confirmedBy.name}` : ''}.`
              : 'Not sent yet. Confirm it once you have verified the order.'}
          </p>
          <div className="mt-2.5">
            {sent ? (
              <Button variant="secondary" size="sm" onClick={() => setDialog('resend')}>
                <Send className="size-4" aria-hidden="true" />
                Resend purchase
              </Button>
            ) : (
              <Button size="sm" onClick={() => setDialog('confirm')}>
                <Send className="size-4" aria-hidden="true" />
                Confirm purchase
              </Button>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={dialog === 'fraud'}
        danger
        title="Mark this order as fraud?"
        message="The order is flagged for review and the customer's phone number is added to the blacklist, so future orders from it are flagged automatically."
        confirmLabel="Mark as fraud"
        loading={fraud.isPending}
        onConfirm={() => fraud.mutate()}
        onClose={close}
      />

      <ConfirmDialog
        open={dialog === 'confirm'}
        title="Send the purchase event?"
        message="This sends the Purchase event to Meta and TikTok for this order. Only do it for genuine orders, because it affects ad optimisation."
        confirmLabel="Send event"
        loading={confirm.isPending}
        onConfirm={() => confirm.mutate()}
        onClose={close}
      />

      <ConfirmDialog
        open={dialog === 'resend'}
        title="Re-send the purchase event?"
        message="The Purchase event was already sent. Sending it again keeps the same event id, so Meta removes the duplicate."
        confirmLabel="Resend"
        loading={resend.isPending}
        onConfirm={() => resend.mutate()}
        onClose={close}
      />

      <Modal
        open={dialog === 'cancel'}
        onClose={cancelFlag.isPending ? () => {} : close}
        size="sm"
        title="Cancel and flag as fraud"
        description="The order is cancelled, flagged, and the phone number is blacklisted."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={close} disabled={cancelFlag.isPending}>
              Back
            </Button>
            <Button type="submit" form="cancel-flag-form" variant="danger" size="sm" loading={cancelFlag.isPending}>
              Cancel &amp; flag
            </Button>
          </>
        }
      >
        <form id="cancel-flag-form" onSubmit={submitCancel} noValidate>
          <label htmlFor="cancel-flag-reason" className="mb-1 block text-xs font-semibold text-slate-700">
            Cancel reason (required)
          </label>
          <TextInput id="cancel-flag-reason" maxLength={255} value={reason} error={reasonError} onChange={(event) => setReason(event.target.value)} />
          {reasonError && <p className="mt-1 text-xs font-medium text-red-600">{reasonError}</p>}
        </form>
      </Modal>
    </Card>
  );
}