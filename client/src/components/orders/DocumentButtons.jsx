import { useState } from 'react';
import { FileText, Printer } from 'lucide-react';
import { downloadInvoice, printLabels } from '@/api/orderBulk';
import Button from '@/components/ui/Button';
import { useToast } from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';

/** Invoice download + shipping label for the order page. */
export default function DocumentButtons({ order }) {
  const toast = useToast();
  const [busy, setBusy] = useState('');

  const run = (key, task, fallback) => async () => {
    setBusy(key);
    try {
      await task();
    } catch (error) {
      toast.error(parseApiError(error, fallback).message);
    } finally {
      setBusy('');
    }
  };

  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        loading={busy === 'invoice'}
        onClick={run('invoice', () => downloadInvoice(order.id, order.orderNumber), 'Could not create the invoice.')}
      >
        <FileText className="size-4" aria-hidden="true" />
        Invoice
      </Button>

      <Button
        variant="secondary"
        size="sm"
        loading={busy === 'label'}
        onClick={run('label', () => printLabels([order.id], '2x3'), 'Could not create the label.')}
      >
        <Printer className="size-4" aria-hidden="true" />
        Label
      </Button>
    </>
  );
}