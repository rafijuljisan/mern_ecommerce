import { useId, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CUSTOMERS_KEY, customerKey, updateCustomer } from '@/api/customers';
import Button from '@/components/ui/Button';
import Panel from '@/components/ui/Panel';
import { Field, TextArea, TextInput } from '@/components/ui/fields';
import { isBdPhone } from '@/config/customers';
import { useToast } from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';
import { EMAIL_RE } from '@/lib/validators';

const initialForm = (customer) => ({
  name: customer.name ?? '',
  email: customer.email ?? '',
  phone: customer.phone ?? '',
  address: customer.address ?? '',
});

function validate(form, isGuest) {
  const errors = {};
  if (!form.name.trim()) errors.name = 'Name is required';
  else if (form.name.trim().length > 255) errors.name = 'Name is too long';

  if (form.email.trim()) {
    if (!EMAIL_RE.test(form.email.trim())) errors.email = 'Enter a valid email';
  } else if (!isGuest) {
    errors.email = 'Email is required for registered customers';
  }

  if (form.phone.trim() && !isBdPhone(form.phone)) errors.phone = 'Enter a valid Bangladeshi mobile number (01XXXXXXXXX)';
  if (form.address.length > 1000) errors.address = 'Address is too long';
  return errors;
}

function ReadOnly({ customer }) {
  const rows = [
    ['Name', customer.name],
    ['Email', customer.email ?? 'No email'],
    ['Phone', customer.phone ?? '—'],
    ['Address', customer.address ?? '—'],
  ];
  return (
    <dl className="divide-y divide-slate-100 text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-4 py-2">
          <dt className="shrink-0 text-slate-500">{label}</dt>
          <dd className="min-w-0 whitespace-pre-line break-words text-right font-medium text-slate-900">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Name, email, phone and main address. Remount with a new `key` when the saved record changes. */
export default function CustomerProfileForm({ customer, canEdit }) {
  const formId = useId();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [form, setForm] = useState(() => initialForm(customer));
  const [errors, setErrors] = useState({});
  const [duplicate, setDuplicate] = useState(null); // { message, otherId, otherName }

  const original = initialForm(customer);
  const dirty = Object.keys(original).some((key) => form[key].trim() !== original[key].trim());

  const save = useMutation({
    mutationFn: (payload) => updateCustomer(customer.id, payload),
    onSuccess: (saved) => {
      // The server returns the stored record, so the form shows exactly what was saved.
      queryClient.setQueryData(customerKey(customer.id), saved);
      queryClient.invalidateQueries({ queryKey: CUSTOMERS_KEY, refetchType: 'none' });
      setDuplicate(null);
      toast.success('Customer details saved.');
    },
    onError: (error) => {
      const conflict = error?.response?.data?.errors?.find?.((item) => item.code === 'duplicate_phone');
      if (error?.response?.status === 409 && conflict) {
        setDuplicate({ message: error.response.data.message, otherId: conflict.otherId, otherName: conflict.otherName });
        setErrors({ phone: conflict.message });
        return;
      }

      const { message, fieldErrors } = parseApiError(error, 'Could not save the customer.');
      setErrors(fieldErrors);
      if (Object.keys(fieldErrors).length === 0) toast.error(message);
    },
  });

  const set = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => (current[key] ? { ...current, [key]: undefined } : current));
    if (key === 'phone') setDuplicate(null);
  };

  const submit = (allowDuplicatePhone = false) => {
    const found = validate(form, customer.isGuest);
    setErrors(found);
    if (Object.keys(found).length) {
      document.getElementById(formId)?.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }

    save.mutate({
      name: form.name.trim(),
      email: form.email.trim().toLowerCase() || null,
      phone: form.phone.trim() || null,
      address: form.address.trim() || null,
      allowDuplicatePhone,
    });
  };

  if (!canEdit) {
    return (
      <Panel title="Details">
        <ReadOnly customer={customer} />
      </Panel>
    );
  }

  return (
    <Panel title="Details" description="Contact info and main address">
      <form
        id={formId}
        noValidate
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          submit(false);
        }}
      >
        <Field label="Name" required name="name" htmlFor={`${formId}-name`} error={errors.name}>
          <TextInput id={`${formId}-name`} value={form.name} maxLength={255} error={errors.name} onChange={(event) => set('name', event.target.value)} />
        </Field>

        <Field
          label="Email"
          required={!customer.isGuest}
          name="email"
          htmlFor={`${formId}-email`}
          error={errors.email}
          hint={customer.isGuest ? 'Guest account. Adding a real email makes it a registered customer.' : undefined}
        >
          <TextInput id={`${formId}-email`} type="email" value={form.email} maxLength={255} error={errors.email} onChange={(event) => set('email', event.target.value)} />
        </Field>

        <Field label="Phone" name="phone" htmlFor={`${formId}-phone`} error={errors.phone} hint="Saved as 01XXXXXXXXX. Checkout matches customers by this number.">
          <TextInput id={`${formId}-phone`} type="tel" inputMode="tel" value={form.phone} maxLength={30} error={errors.phone} onChange={(event) => set('phone', event.target.value)} />
        </Field>

        {duplicate && (
          <div role="alert" className="space-y-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            <p className="flex gap-1.5">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              <span>{duplicate.message}</span>
            </p>
            <div className="flex flex-wrap items-center gap-3 pl-5">
              <Link to={`/customers/${duplicate.otherId}`} className="font-semibold underline">
                Open {duplicate.otherName}
              </Link>
              <Button size="sm" variant="secondary" loading={save.isPending} onClick={() => submit(true)}>
                Save anyway
              </Button>
            </div>
          </div>
        )}

        <Field label="Main address" name="address" htmlFor={`${formId}-address`} error={errors.address}>
          <TextArea id={`${formId}-address`} rows={3} value={form.address} maxLength={1000} error={errors.address} onChange={(event) => set('address', event.target.value)} />
        </Field>

        <div className="flex justify-end gap-2 pt-1">
          {dirty && (
            <Button
              variant="ghost"
              size="sm"
              disabled={save.isPending}
              onClick={() => {
                setForm(original);
                setErrors({});
                setDuplicate(null);
              }}
            >
              Discard
            </Button>
          )}
          <Button type="submit" size="sm" loading={save.isPending} disabled={!dirty}>
            Save changes
          </Button>
        </div>
      </form>
    </Panel>
  );
}