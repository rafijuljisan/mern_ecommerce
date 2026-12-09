import { useEffect, useState } from 'react';
import { updateCustomer } from '@/api/orderActions';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import { Field, TextArea, TextInput } from '@/components/ui/fields';
import { useOrderAction } from '@/hooks/useOrderAction';

const fromOrder = (order) => ({
  name: order.customerName ?? '',
  phone: order.customerPhone ?? '',
  email: order.customerEmail ?? '',
  address: order.shippingAddress ?? '',
  city: order.city ?? '',
  postal: order.postalCode ?? '',
  notes: order.customerNote ?? '',
});

export default function EditCustomerDialog({ order, open, onClose }) {
  const [form, setForm] = useState(() => fromOrder(order));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!open) return;
    setForm(fromOrder(order));
    setErrors({});
    setFormError('');
  }, [open, order]);

  const mutation = useOrderAction((payload) => updateCustomer(order.id, payload), {
    fallback: 'Could not update the customer details.',
    onDone: onClose,
    onFail: (parsed) => {
      setErrors(parsed.fieldErrors);
      setFormError(Object.keys(parsed.fieldErrors).length === 0 ? parsed.message : '');
    },
  });

  const set = (key) => (event) => {
    setForm((current) => ({ ...current, [key]: event.target.value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const submit = (event) => {
    event.preventDefault();
    setFormError('');

    const found = {};
    if (!form.name.trim()) found.name = 'Name is required';
    if (!form.address.trim()) found.address = 'Address is required';
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    mutation.mutate({
      name: form.name.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      address: form.address.trim(),
      city: form.city.trim(),
      postal: form.postal.trim(),
      notes: form.notes.trim(),
    });
  };

  return (
    <Modal
      open={open}
      onClose={mutation.isPending ? () => {} : onClose}
      size="lg"
      title="Edit customer details"
      description={`Order #${order.orderNumber}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="customer-form" loading={mutation.isPending}>
            Save changes
          </Button>
        </>
      }
    >
      <form id="customer-form" onSubmit={submit} noValidate className="space-y-4">
        {formError && <Alert variant="error">{formError}</Alert>}

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Name" required htmlFor="cu-name" error={errors.name}>
            <TextInput id="cu-name" value={form.name} error={errors.name} maxLength={255} onChange={set('name')} />
          </Field>
          <Field label="Phone" htmlFor="cu-phone" error={errors.phone} hint="11-digit mobile number">
            <TextInput id="cu-phone" value={form.phone} error={errors.phone} maxLength={20} onChange={set('phone')} />
          </Field>
          <Field label="Email" htmlFor="cu-email" error={errors.email} className="sm:col-span-2">
            <TextInput id="cu-email" type="email" value={form.email} error={errors.email} maxLength={255} onChange={set('email')} />
          </Field>
          <Field label="Address" required htmlFor="cu-address" error={errors.address} className="sm:col-span-2">
            <TextArea id="cu-address" rows={2} maxLength={255} value={form.address} error={errors.address} onChange={set('address')} />
          </Field>
          <Field label="City" htmlFor="cu-city" error={errors.city}>
            <TextInput id="cu-city" value={form.city} error={errors.city} maxLength={100} onChange={set('city')} />
          </Field>
          <Field label="Postal code" htmlFor="cu-postal" error={errors.postal}>
            <TextInput id="cu-postal" value={form.postal} error={errors.postal} maxLength={100} onChange={set('postal')} />
          </Field>
          <Field label="Delivery note" htmlFor="cu-notes" error={errors.notes} className="sm:col-span-2">
            <TextArea id="cu-notes" rows={2} maxLength={500} showCount value={form.notes} error={errors.notes} onChange={set('notes')} />
          </Field>
        </div>
      </form>
    </Modal>
  );
}