import { useEffect, useState } from 'react';
import { updateTracking } from '@/api/orderActions';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import { Field, TextInput } from '@/components/ui/fields';
import { useOrderAction } from '@/hooks/useOrderAction';

export default function TrackingDialog({ order, open, onClose }) {
  const [number, setNumber] = useState('');
  const [url, setUrl] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!open) return;
    setNumber(order.delivery.trackingNumber ?? '');
    setUrl(order.delivery.trackingUrl ?? '');
    setErrors({});
    setFormError('');
  }, [open, order]);

  const mutation = useOrderAction((payload) => updateTracking(order.id, payload), {
    fallback: 'Could not save the tracking information.',
    onDone: onClose,
    onFail: (parsed) => {
      setErrors(parsed.fieldErrors);
      setFormError(Object.keys(parsed.fieldErrors).length === 0 ? parsed.message : '');
    },
  });

  const willShip = number.trim() !== '' && !['shipped', 'delivered', 'cancelled'].includes(order.status);

  const submit = (event) => {
    event.preventDefault();
    setErrors({});
    setFormError('');
    mutation.mutate({ trackingNumber: number.trim(), trackingUrl: url.trim() });
  };

  return (
    <Modal
      open={open}
      onClose={mutation.isPending ? () => {} : onClose}
      size="sm"
      title="Tracking information"
      description={`Order #${order.orderNumber}`}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="tracking-form" size="sm" loading={mutation.isPending}>
            Save
          </Button>
        </>
      }
    >
      <form id="tracking-form" onSubmit={submit} noValidate className="space-y-4">
        {formError && <Alert variant="error">{formError}</Alert>}

        <Field label="Tracking number" htmlFor="tr-number" error={errors.trackingNumber}>
          <TextInput id="tr-number" value={number} maxLength={100} error={errors.trackingNumber} onChange={(event) => setNumber(event.target.value)} />
        </Field>

        <Field label="Tracking URL" htmlFor="tr-url" error={errors.trackingUrl}>
          <TextInput
            id="tr-url"
            type="url"
            placeholder="https://"
            value={url}
            maxLength={500}
            error={errors.trackingUrl}
            onChange={(event) => setUrl(event.target.value)}
          />
        </Field>

        {willShip && <Alert variant="info">Saving a tracking number moves this order to Shipped.</Alert>}
      </form>
    </Modal>
  );
}