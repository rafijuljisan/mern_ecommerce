import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  STOCK_INCIDENTS_KEY,
  fileIncidentClaim,
  recordClaimPayment,
  reverseIncident,
} from '@/api/stockIncidents';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import { todayInDhaka } from '@/config/coupons';
import { inputClass, makeToken } from '@/config/stockIncidents';
import { useToast } from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';

const labelClass = 'mb-1 block text-xs font-semibold text-slate-600';

const ucfirst = (value) => (value ? value.charAt(0).toUpperCase() + value.slice(1) : '');

/** Runs a mutation, refreshes the list and shows a toast. Errors stay in the dialog. */
function useIncidentAction(mutationFn, successMessage, onClose) {
  const toast = useToast();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: () => {
      toast.success(successMessage);
      queryClient.invalidateQueries({ queryKey: STOCK_INCIDENTS_KEY });
      onClose();
    },
  });
}

/** action 'file': file a claim against the courier. action 'pay': record compensation received. */
export function ClaimDialog({ incident, action, onClose }) {
  const isPay = action === 'pay';

  const [amount, setAmount] = useState(isPay ? String(incident.claim.outstanding) : '');
  const [date, setDate] = useState(todayInDhaka);
  const [reference, setReference] = useState('');
  const [token] = useState(makeToken);

  const mutation = useIncidentAction(
    () =>
      isPay
        ? recordClaimPayment(incident.id, { amount: Number(amount), date, reference, token })
        : fileIncidentClaim(incident.id, Number(amount)),
    isPay ? 'Compensation recorded.' : 'Claim filed.',
    onClose
  );

  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      title={isPay ? 'Record compensation received' : 'File a courier claim'}
      description={`${incident.number} · ${incident.productName} × ${incident.quantity} · ${ucfirst(incident.courier)}`}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" loading={mutation.isPending} onClick={() => mutation.mutate()}>
            {isPay ? 'Record payment' : 'File claim'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {mutation.isError && <Alert variant="error">{parseApiError(mutation.error).message}</Alert>}

        <div>
          <label htmlFor="claim-amount" className={labelClass}>
            Amount (৳)
          </label>
          <input
            id="claim-amount"
            type="number"
            step="0.01"
            min={0}
            className={inputClass}
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </div>

        {isPay && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="claim-date" className={labelClass}>
                Date
              </label>
              <input id="claim-date" type="date" max={todayInDhaka()} className={inputClass} value={date} onChange={(event) => setDate(event.target.value)} />
            </div>
            <div>
              <label htmlFor="claim-reference" className={labelClass}>
                Reference
              </label>
              <input
                id="claim-reference"
                type="text"
                maxLength={100}
                className={inputClass}
                value={reference}
                onChange={(event) => setReference(event.target.value)}
              />
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

/** Reverses the whole batch the incident belongs to. */
export function ReverseDialog({ incident, onClose }) {
  const [reason, setReason] = useState('');
  const mutation = useIncidentAction(
    () => reverseIncident(incident.id, reason),
    'Incident reversed. Stock and order status are restored.',
    onClose
  );

  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      title={`Reverse ${incident.number}?`}
      description="Use this when the parcel or product was found, or the incident was entered by mistake. Stock and the order status are restored. A claim payment you recorded stays on record: settle it with the courier separately."
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="danger" size="sm" loading={mutation.isPending} onClick={() => mutation.mutate()}>
            Reverse incident
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {mutation.isError && <Alert variant="error">{parseApiError(mutation.error).message}</Alert>}

        <div>
          <label htmlFor="reverse-reason" className={labelClass}>
            Reason
          </label>
          <textarea
            id="reverse-reason"
            rows={3}
            maxLength={400}
            className={`${inputClass} h-auto py-2`}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </div>
      </div>
    </Modal>
  );
}