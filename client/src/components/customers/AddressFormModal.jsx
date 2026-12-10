import { useEffect, useId, useRef, useState } from 'react';
import { createCustomerAddress, customerKey, updateCustomerAddress } from '@/api/customers';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import { Field, SelectInput, TextArea, TextInput, ToggleRow } from '@/components/ui/fields';
import { ADDRESS_LABELS, isBdPhone } from '@/config/customers';
import { useRecordForm } from '@/hooks/useRecordForm';

const LABEL_OPTIONS = ADDRESS_LABELS.map((label) => ({ value: label, label }));

function validate(form) {
  const errors = {};
  if (!form.recipientName.trim()) errors.recipientName = 'Recipient name is required';
  if (!form.phone.trim()) errors.phone = 'Phone is required';
  else if (!isBdPhone(form.phone)) errors.phone = 'Enter a valid Bangladeshi mobile number (01XXXXXXXXX)';
  if (!form.address.trim()) errors.address = 'Address is required';
  else if (form.address.length > 500) errors.address = 'Address is too long';
  if (!form.city.trim()) errors.city = 'City is required';
  if (form.postalCode.length > 20) errors.postalCode = 'Postal code is too long';
  return errors;
}

/**
 * Add or edit a saved address. `prefill` comes from an address used on a past order.
 * Mount only while open (use a `key`).
 */
export default function AddressFormModal({ customer, address, prefill, onClose }) {
  const isEdit = Boolean(address);
  const formId = useId();
  const firstRef = useRef(null);
  const source = address ?? prefill ?? {};

  const [form, setForm] = useState(() => ({
    label: source.label ?? 'Home',
    recipientName: source.recipientName ?? customer.name ?? '',
    phone: source.phone ?? customer.phone ?? '',
    address: source.address ?? '',
    city: source.city ?? '',
    postalCode: source.postalCode ?? '',
    isDefault: address ? address.isDefault : customer.addresses.length === 0,
  }));

  const { errors, setErrors, clearError, saving, submit, close } = useRecordForm({
    queryKey: customerKey(customer.id),
    noun: 'address',
    isEdit,
    onClose,
    save: (payload) => (isEdit ? updateCustomerAddress(customer.id, address.id, payload) : createCustomerAddress(customer.id, payload)),
  });

  useEffect(() => {
    firstRef.current?.focus();
  }, []);

  const set = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    clearError(key);
  };

  const onSubmit = (event) => {
    event.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) {
      document.getElementById(formId)?.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }

    submit({
      label: form.label,
      recipientName: form.recipientName.trim(),
      phone: form.phone.trim(),
      address: form.address.trim(),
      city: form.city.trim(),
      postalCode: form.postalCode.trim() || null,
      isDefault: form.isDefault,
    });
  };

  return (
    <Modal
      open
      onClose={close}
      title={isEdit ? 'Edit address' : 'Add address'}
      description={customer.name}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={close} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form={formId} size="sm" loading={saving}>
            {isEdit ? 'Save changes' : 'Save address'}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={onSubmit} noValidate className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Label" name="label" htmlFor={`${formId}-label`}>
            <SelectInput id={`${formId}-label`} options={LABEL_OPTIONS} value={form.label} onChange={(event) => set('label', event.target.value)} />
          </Field>

          <Field label="Recipient" required name="recipientName" htmlFor={`${formId}-recipient`} error={errors.recipientName} className="sm:col-span-2">
            <TextInput
              ref={firstRef}
              id={`${formId}-recipient`}
              value={form.recipientName}
              maxLength={255}
              error={errors.recipientName}
              onChange={(event) => set('recipientName', event.target.value)}
            />
          </Field>
        </div>

        <Field label="Phone" required name="phone" htmlFor={`${formId}-phone`} error={errors.phone}>
          <TextInput id={`${formId}-phone`} type="tel" inputMode="tel" value={form.phone} maxLength={30} error={errors.phone} onChange={(event) => set('phone', event.target.value)} />
        </Field>

        <Field label="Address" required name="address" htmlFor={`${formId}-address`} error={errors.address}>
          <TextArea id={`${formId}-address`} rows={3} value={form.address} maxLength={500} showCount error={errors.address} onChange={(event) => set('address', event.target.value)} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="City / district" required name="city" htmlFor={`${formId}-city`} error={errors.city}>
            <TextInput id={`${formId}-city`} value={form.city} maxLength={100} error={errors.city} onChange={(event) => set('city', event.target.value)} />
          </Field>

          <Field label="Postal code" name="postalCode" htmlFor={`${formId}-postal`} error={errors.postalCode}>
            <TextInput id={`${formId}-postal`} value={form.postalCode} maxLength={20} error={errors.postalCode} onChange={(event) => set('postalCode', event.target.value)} />
          </Field>
        </div>

        {!(isEdit && address.isDefault) && (
          <div className="rounded-md border border-slate-200 p-3">
            <ToggleRow
              label="Default address"
              description="Used first when this customer orders again."
              checked={form.isDefault}
              onChange={(value) => set('isDefault', value)}
            />
          </div>
        )}
      </form>
    </Modal>
  );
}