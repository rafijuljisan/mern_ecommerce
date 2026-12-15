import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ADDRESSES_KEY, saveAddress } from '@/api/account';
import Field from '@/components/ui/Field';
import FormAlert from '@/components/ui/FormAlert';
import LoadingButton from '@/components/ui/LoadingButton';
import Modal from '@/components/ui/Modal';
import TextInput from '@/components/ui/TextInput';
import useToast from '@/hooks/useToast';
import { isValidBdPhone } from '@/lib/checkout';
import { parseApiError } from '@/lib/errors';

const LABELS = ['Home', 'Work', 'Other'];

const blank = (name = '', phone = '') => ({ label: 'Home', recipientName: name, phone, address: '', city: '', postalCode: '', isDefault: false });

const fromAddress = (address) => ({
  label: address.label,
  recipientName: address.recipientName,
  phone: address.phone,
  address: address.address,
  city: address.city,
  postalCode: address.postalCode ?? '',
  isDefault: address.isDefault,
});

function validate(form) {
  const errors = {};
  if (!form.recipientName.trim()) errors.recipientName = 'Enter the recipient name';
  if (!form.phone.trim()) errors.phone = 'Enter a phone number';
  else if (!isValidBdPhone(form.phone)) errors.phone = 'Enter a valid mobile number (01XXXXXXXXX)';
  if (!form.address.trim()) errors.address = 'Enter the street address';
  if (!form.city.trim()) errors.city = 'Enter the city';
  return errors;
}

/** Add or edit a saved address. Pass `address` to edit; `defaults` (name, phone) pre-fill a new one. */
export default function AddressFormModal({ address, defaults, forceDefault = false, onClose }) {
  const queryClient = useQueryClient();
  const toast = useToast();

  const [form, setForm] = useState(() => (address ? fromAddress(address) : { ...blank(defaults?.name, defaults?.phone), isDefault: forceDefault }));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');

  const save = useMutation({
    mutationFn: saveAddress,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ADDRESSES_KEY });
      toast.success(address ? 'Address updated.' : 'Address saved.');
      onClose();
    },
    onError: (caught) => {
      const parsed = parseApiError(caught, 'Could not save the address.');
      setErrors(parsed.fieldErrors);
      if (Object.keys(parsed.fieldErrors).length === 0) setFormError(parsed.message);
    },
  });

  const set = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => (current[key] ? { ...current, [key]: undefined } : current));
  };

  const submit = (event) => {
    event.preventDefault();

    const found = validate(form);
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) return;

    save.mutate({
      id: address?.id,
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
      size="lg"
      title={address ? 'Edit address' : 'Add an address'}
      onClose={onClose}
      dismissible={!save.isPending}
      footer={
        <>
          <LoadingButton variant="ghost" size="sm" onClick={onClose} disabled={save.isPending}>
            Cancel
          </LoadingButton>
          <LoadingButton size="sm" type="submit" form="address-form" loading={save.isPending}>
            {address ? 'Save changes' : 'Save address'}
          </LoadingButton>
        </>
      }
    >
      <form id="address-form" onSubmit={submit} noValidate className="space-y-4">
        {formError && <FormAlert>{formError}</FormAlert>}

        <fieldset>
          <legend className="ac-label">Label</legend>
          <div className="flex gap-2">
            {LABELS.map((label) => (
              <label
                key={label}
                className={`flex-1 cursor-pointer rounded-control border px-3 py-2 text-center text-sm font-semibold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent-500 ${
                  form.label === label ? 'border-accent-400 bg-accent-50 text-accent-ink' : 'border-line-strong text-ink-soft hover:border-accent-300'
                }`}
              >
                <input type="radio" name="label" value={label} checked={form.label === label} onChange={() => set('label', label)} className="sr-only" />
                {label}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Recipient name" htmlFor="address-name" required error={errors.recipientName}>
            <TextInput
              id="address-name"
              name="recipientName"
              autoComplete="name"
              maxLength={255}
              value={form.recipientName}
              error={errors.recipientName}
              onChange={(event) => set('recipientName', event.target.value)}
            />
          </Field>

          <Field label="Mobile number" htmlFor="address-phone" required error={errors.phone}>
            <TextInput
              id="address-phone"
              type="tel"
              name="phone"
              inputMode="tel"
              autoComplete="tel"
              maxLength={30}
              placeholder="01XXXXXXXXX"
              value={form.phone}
              error={errors.phone}
              onChange={(event) => set('phone', event.target.value)}
            />
          </Field>
        </div>

        <Field label="Street address" htmlFor="address-street" required error={errors.address}>
          <TextInput
            as="textarea"
            id="address-street"
            name="address"
            rows={2}
            maxLength={500}
            autoComplete="street-address"
            placeholder="House, road, area"
            value={form.address}
            error={errors.address}
            onChange={(event) => set('address', event.target.value)}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="City" htmlFor="address-city" required error={errors.city}>
            <TextInput id="address-city" name="city" autoComplete="address-level2" maxLength={100} value={form.city} error={errors.city} onChange={(event) => set('city', event.target.value)} />
          </Field>

          <Field label="Postal code" htmlFor="address-postal" error={errors.postalCode}>
            <TextInput
              id="address-postal"
              name="postalCode"
              autoComplete="postal-code"
              maxLength={20}
              value={form.postalCode}
              error={errors.postalCode}
              onChange={(event) => set('postalCode', event.target.value)}
            />
          </Field>
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-ink">
          <input
            type="checkbox"
            checked={form.isDefault}
            disabled={forceDefault || address?.isDefault}
            onChange={(event) => set('isDefault', event.target.checked)}
            className="size-4 accent-[var(--sf-accent-600)]"
          />
          Use as my default address
        </label>
      </form>
    </Modal>
  );
}
