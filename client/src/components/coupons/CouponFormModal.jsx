import { useEffect, useId, useRef, useState } from 'react';
import { COUPONS_KEY, createCoupon, updateCoupon } from '@/api/coupons';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import { Field, SelectInput, TextInput, ToggleRow } from '@/components/ui/fields';
import { COUPON_TYPES } from '@/config/coupons';
import { useRecordForm } from '@/hooks/useRecordForm';

const CODE_RE = /^[A-Za-z0-9_-]+$/;

const optionalNumber = (text) => (text === '' ? null : Number(text));

function validate(form) {
  const errors = {};
  const code = form.code.trim();
  const value = form.value === '' ? NaN : Number(form.value);
  const minSpend = optionalNumber(form.minSpend);

  if (code.length < 2) errors.code = 'The code must be at least 2 characters';
  else if (code.length > 50) errors.code = 'The code is too long';
  else if (!CODE_RE.test(code)) errors.code = 'Use letters, numbers, - or _ only';

  if (!Number.isFinite(value)) errors.value = 'Enter the discount';
  else if (value < 0) errors.value = 'Must be 0 or more';
  else if (form.type === 'percent' && value > 100) errors.value = 'A percent coupon cannot be more than 100';

  if (minSpend !== null && (!Number.isFinite(minSpend) || minSpend < 0)) errors.minSpend = 'Must be 0 or more';

  return errors;
}

/** Create / edit modal. Mount it only while open (use a `key`): the form starts from props. */
export default function CouponFormModal({ coupon, onClose }) {
  const isEdit = Boolean(coupon);
  const formId = useId();
  const codeRef = useRef(null);

  const [form, setForm] = useState(() => ({
    code: coupon?.code ?? '',
    type: coupon?.type ?? 'fixed',
    value: coupon ? String(coupon.value) : '',
    minSpend: coupon?.minSpend != null ? String(coupon.minSpend) : '',
    expiresOn: coupon?.expiresOn ?? '',
    isActive: coupon?.isActive ?? true,
  }));

  const { errors, setErrors, clearError, saving, submit, close } = useRecordForm({
    queryKey: COUPONS_KEY,
    noun: 'coupon',
    isEdit,
    onClose,
    save: (payload) => (isEdit ? updateCoupon(coupon.id, payload) : createCoupon(payload)),
  });

  useEffect(() => {
    codeRef.current?.focus();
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
      code: form.code.trim().toUpperCase(),
      type: form.type,
      value: Number(form.value),
      minSpend: optionalNumber(form.minSpend),
      expiresOn: form.expiresOn || null,
      isActive: form.isActive,
    });
  };

  return (
    <Modal
      open
      onClose={close}
      title={isEdit ? 'Edit coupon' : 'Add coupon'}
      description={isEdit ? coupon.code : 'Customers enter the code at checkout.'}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={close} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form={formId} size="sm" loading={saving}>
            {isEdit ? 'Save changes' : 'Create coupon'}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={onSubmit} noValidate className="space-y-4">
        <Field label="Code" required name="code" htmlFor={`${formId}-code`} error={errors.code} hint="Letters, numbers, - and _. Not case sensitive.">
          <TextInput
            ref={codeRef}
            id={`${formId}-code`}
            value={form.code}
            maxLength={50}
            error={errors.code}
            inputClassName="font-mono uppercase"
            onChange={(event) => set('code', event.target.value.replace(/\s/g, '').toUpperCase())}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Type" required name="type" htmlFor={`${formId}-type`} error={errors.type}>
            <SelectInput
              id={`${formId}-type`}
              options={COUPON_TYPES}
              value={form.type}
              error={errors.type}
              onChange={(event) => set('type', event.target.value)}
            />
          </Field>

          <Field label="Discount" required name="value" htmlFor={`${formId}-value`} error={errors.value}>
            <TextInput
              id={`${formId}-value`}
              type="number"
              inputMode="decimal"
              min="0"
              max={form.type === 'percent' ? '100' : undefined}
              step="0.01"
              value={form.value}
              prefix={form.type === 'fixed' ? '৳' : undefined}
              suffix={form.type === 'percent' ? '%' : undefined}
              error={errors.value}
              onChange={(event) => set('value', event.target.value)}
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Minimum spend" name="minSpend" htmlFor={`${formId}-min`} error={errors.minSpend} hint="Leave empty for no minimum.">
            <TextInput
              id={`${formId}-min`}
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={form.minSpend}
              prefix="৳"
              error={errors.minSpend}
              onChange={(event) => set('minSpend', event.target.value)}
            />
          </Field>

          <Field label="Last valid day" name="expiresOn" htmlFor={`${formId}-expires`} error={errors.expiresOn} hint="Dhaka time. Leave empty for no expiry.">
            <TextInput
              id={`${formId}-expires`}
              type="date"
              value={form.expiresOn}
              error={errors.expiresOn}
              onChange={(event) => set('expiresOn', event.target.value)}
            />
          </Field>
        </div>

        <div className="rounded-md border border-slate-200 p-3">
          <ToggleRow
            label="Active"
            description="Inactive coupons are rejected at checkout."
            checked={form.isActive}
            onChange={(value) => set('isActive', value)}
          />
        </div>
      </form>
    </Modal>
  );
}