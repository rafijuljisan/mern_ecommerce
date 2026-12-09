import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CircleDollarSign, Printer, RefreshCw, Repeat2, Send, ShieldCheck, X } from 'lucide-react';
import { ORDERS_KEY } from '@/api/orders';
import {
  STEADFAST_LOCATIONS_KEY,
  bulkConfirmPurchase,
  bulkDispatch,
  bulkMarkPaid,
  bulkStatus,
  bulkSyncCourier,
  fetchSteadfastLocations,
  printLabels,
} from '@/api/orderBulk';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import { Field, SelectInput, TextInput } from '@/components/ui/fields';
import { ORDER_STATUSES } from '@/config/orders';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';

// Same exclusions as the server: Scheduled needs a date, Lost belongs to Stock Incidents.
const BULK_STATUSES = ORDER_STATUSES.filter((status) => !['scheduled', 'lost'].includes(status.key));

/* ------------------------------------ status ------------------------------------ */

function BulkStatusDialog({ ids, open, onClose, onDone }) {
  const [status, setStatus] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setStatus('');
    setReason('');
    setError('');
  }, [open]);

  const mutation = useMutation({
    mutationFn: () => bulkStatus(ids, { status, reason: reason.trim() || undefined }),
    onSuccess: (result) => {
      onDone('Change status', result);
      onClose();
    },
    onError: (failure) => {
      const parsed = parseApiError(failure, 'Could not change the status.');
      setError(Object.values(parsed.fieldErrors)[0] ?? parsed.message);
    },
  });

  const submit = (event) => {
    event.preventDefault();
    if (!status) return setError('Choose the new status.');
    if (status === 'cancelled' && reason.trim().length < 3) return setError('A cancel reason of at least 3 characters is required.');

    setError('');
    return mutation.mutate();
  };

  return (
    <Modal
      open={open}
      onClose={mutation.isPending ? () => {} : onClose}
      size="sm"
      title="Change status"
      description={`${ids.length} selected order${ids.length === 1 ? '' : 's'}`}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="bulk-status-form" size="sm" loading={mutation.isPending} variant={status === 'cancelled' ? 'danger' : 'primary'}>
            Update orders
          </Button>
        </>
      }
    >
      <form id="bulk-status-form" onSubmit={submit} noValidate className="space-y-4">
        {error && <Alert variant="error">{error}</Alert>}

        <Field label="New status" htmlFor="bulk-status">
          <SelectInput id="bulk-status" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">Select status</option>
            {BULK_STATUSES.map((item) => (
              <option key={item.key} value={item.key}>
                {item.label}
              </option>
            ))}
          </SelectInput>
        </Field>

        {(status === 'cancelled' || status === 'on_hold') && (
          <Field label={status === 'cancelled' ? 'Cancel reason (required)' : 'Hold reason (optional)'} htmlFor="bulk-reason">
            <TextInput id="bulk-reason" maxLength={255} value={reason} onChange={(event) => setReason(event.target.value)} />
          </Field>
        )}
      </form>
    </Modal>
  );
}

/* ------------------------------------ dispatch ------------------------------------ */

function BulkDispatchDialog({ ids, open, onClose, onDone }) {
  const [district, setDistrict] = useState('');
  const [thana, setThana] = useState('');
  const [error, setError] = useState('');

  const locations = useQuery({ queryKey: STEADFAST_LOCATIONS_KEY, queryFn: fetchSteadfastLocations, enabled: open, staleTime: 10 * 60_000 });

  useEffect(() => {
    if (!open) return;
    setDistrict('');
    setThana('');
    setError('');
  }, [open]);

  const mutation = useMutation({
    mutationFn: () => bulkDispatch(ids, { districtName: district, thanaName: thana }),
    onSuccess: (result) => {
      onDone('Dispatch with Steadfast', result);
      onClose();
    },
    onError: (failure) => {
      const parsed = parseApiError(failure, 'Dispatch failed.');
      setError(Object.values(parsed.fieldErrors)[0] ?? parsed.message);
    },
  });

  const districts = locations.data?.districts ?? [];
  const thanas = districts.find((item) => item.name === district)?.thanas ?? [];

  const submit = (event) => {
    event.preventDefault();
    if (!district || !thana) return setError('Select a district and a thana.');
    if (ids.length > 25) return setError('Dispatch at most 25 orders at a time.');

    setError('');
    return mutation.mutate();
  };

  return (
    <Modal
      open={open}
      onClose={mutation.isPending ? () => {} : onClose}
      size="sm"
      title="Dispatch with Steadfast"
      description={`${ids.length} selected order${ids.length === 1 ? '' : 's'}, all to the same district and thana`}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="bulk-dispatch-form" size="sm" loading={mutation.isPending}>
            Book {ids.length} parcel{ids.length === 1 ? '' : 's'}
          </Button>
        </>
      }
    >
      <form id="bulk-dispatch-form" onSubmit={submit} noValidate className="space-y-4">
        {error && <Alert variant="error">{error}</Alert>}
        {locations.isError && <Alert variant="error">{parseApiError(locations.error, 'Could not load the Steadfast locations.').message}</Alert>}
        {locations.data?.usingFallback && <Alert variant="info">Steadfast is unreachable, so this is the last saved list. It may be slightly out of date.</Alert>}

        <Field label="District" htmlFor="bulk-district">
          <SelectInput
            id="bulk-district"
            value={district}
            disabled={locations.isPending}
            onChange={(event) => {
              setDistrict(event.target.value);
              setThana('');
            }}
          >
            <option value="">{locations.isPending ? 'Loading…' : 'Select district'}</option>
            {districts.map((item) => (
              <option key={item.name} value={item.name}>
                {item.name}
              </option>
            ))}
          </SelectInput>
        </Field>

        <Field label="Thana" htmlFor="bulk-thana">
          <SelectInput id="bulk-thana" value={thana} disabled={!district} onChange={(event) => setThana(event.target.value)}>
            <option value="">Select thana</option>
            {thanas.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </SelectInput>
        </Field>

        <p className="text-xs text-slate-500">Orders that already have a courier or use direct delivery are skipped.</p>
      </form>
    </Modal>
  );
}

/* ------------------------------------- result ------------------------------------- */

function ResultDialog({ result, onClose }) {
  return (
    <Modal
      open={Boolean(result)}
      onClose={onClose}
      size="sm"
      title={result?.title ?? ''}
      description={result?.message}
      footer={
        <Button size="sm" onClick={onClose}>
          Close
        </Button>
      }
    >
      {result?.skipped.length > 0 && (
        <>
          <p className="mb-2 text-xs font-semibold text-slate-700">Skipped</p>
          <ul className="max-h-64 space-y-1.5 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
            {result.skipped.map((line) => (
              <li key={line} className="break-words">
                {line}
              </li>
            ))}
          </ul>
        </>
      )}
    </Modal>
  );
}

/* -------------------------------------- bar -------------------------------------- */

/** Sticky bar for the selected orders. The dialogs stay mounted so a result can show after the selection clears. */
export default function BulkActionBar({ ids, onClear }) {
  const { can } = useAuth();
  const queryClient = useQueryClient();
  const toast = useToast();

  const [statusOpen, setStatusOpen] = useState(false);
  const [dispatchOpen, setDispatchOpen] = useState(false);
  const [result, setResult] = useState(null);
  const [labelSize, setLabelSize] = useState('2x3');
  const [printing, setPrinting] = useState(false);

  const canEdit = can('orders.edit');

  const finish = (title, outcome) => {
    queryClient.invalidateQueries({ queryKey: ORDERS_KEY });
    onClear();

    if (outcome.skipped.length > 0) setResult({ title, message: outcome.message, skipped: outcome.skipped });
    else toast.success(outcome.message);
  };

  const fail = (fallback) => (error) => toast.error(parseApiError(error, fallback).message);

  const markPaid = useMutation({
    mutationFn: () => bulkMarkPaid(ids),
    onSuccess: (outcome) => finish('Mark paid', outcome),
    onError: fail('Could not mark the orders paid.'),
  });

  const confirmPurchases = useMutation({
    mutationFn: () => bulkConfirmPurchase(ids),
    onSuccess: (outcome) => finish('Confirm purchase', outcome),
    onError: fail('Could not send the purchase events.'),
  });

  const sync = useMutation({
    mutationFn: () => bulkSyncCourier(ids),
    onSuccess: (outcome) => finish('Sync courier', outcome),
    onError: fail('Could not sync the courier status.'),
  });

  const print = async () => {
    if (ids.length > 50) return toast.error('Print at most 50 labels at a time.');

    setPrinting(true);
    try {
      await printLabels(ids, labelSize);
    } catch (error) {
      toast.error(parseApiError(error, 'Could not create the labels.').message);
    } finally {
      setPrinting(false);
    }
    return undefined;
  };

  return (
    <>
      {ids.length > 0 && (
        <div className="sticky bottom-4 z-30 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-lg">
          <span className="mr-1 text-sm font-semibold text-slate-900">{ids.length} selected</span>

          {canEdit && (
            <>
              <Button variant="secondary" size="sm" onClick={() => setStatusOpen(true)}>
                <Repeat2 className="size-4" aria-hidden="true" />
                Change status
              </Button>
              <Button variant="secondary" size="sm" onClick={() => markPaid.mutate()} loading={markPaid.isPending}>
                <CircleDollarSign className="size-4" aria-hidden="true" />
                Mark paid
              </Button>
              <Button variant="secondary" size="sm" onClick={() => sync.mutate()} loading={sync.isPending}>
                <RefreshCw className="size-4" aria-hidden="true" />
                Sync courier
              </Button>
              <Button variant="secondary" size="sm" onClick={() => confirmPurchases.mutate()} loading={confirmPurchases.isPending}>
                <ShieldCheck className="size-4" aria-hidden="true" />
                Confirm purchase
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setDispatchOpen(true)}>
                <Send className="size-4" aria-hidden="true" />
                Dispatch
              </Button>
            </>
          )}

          <div className="flex items-center gap-1.5">
            <SelectInput
              size="sm"
              aria-label="Label size"
              value={labelSize}
              onChange={(event) => setLabelSize(event.target.value)}
              options={[
                { value: '2x3', label: '2×3 in' },
                { value: '3x3', label: '3×3 in' },
              ]}
            />
            <Button variant="secondary" size="sm" onClick={print} loading={printing}>
              <Printer className="size-4" aria-hidden="true" />
              Labels
            </Button>
          </div>

          <button type="button" onClick={onClear} className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-slate-500 transition hover:text-slate-800">
            <X className="size-3.5" aria-hidden="true" /> Clear
          </button>
        </div>
      )}

      <BulkStatusDialog ids={ids} open={statusOpen} onClose={() => setStatusOpen(false)} onDone={finish} />
      <BulkDispatchDialog ids={ids} open={dispatchOpen} onClose={() => setDispatchOpen(false)} onDone={finish} />
      <ResultDialog result={result} onClose={() => setResult(null)} />
    </>
  );
}