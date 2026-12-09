import { useEffect, useId, useRef, useState } from 'react';
import { ZONES_KEY, createZone, updateZone } from '@/api/shipping';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import { Field, SelectInput, TextInput, ToggleRow } from '@/components/ui/fields';
import { COURIER_OPTIONS } from '@/config/shipping';
import { useRecordForm } from '@/hooks/useRecordForm';

const optionalNumber = (text) => (text === '' ? null : Number(text));
const isMoney = (number) => Number.isFinite(number) && number >= 0;

function validate(form) {
  const errors = {};
  const freeAbove = optionalNumber(form.freeAbove);
  const sortOrder = Number(form.sortOrder);

  if (!form.name.trim()) errors.name = 'Name is required';
  if (form.baseCharge === '' || !isMoney(Number(form.baseCharge))) errors.baseCharge = 'Enter 0 or more';
  if (form.perKgCharge === '' || !isMoney(Number(form.perKgCharge))) errors.perKgCharge = 'Enter 0 or more';
  if (freeAbove !== null && !isMoney(freeAbove)) errors.freeAbove = 'Enter 0 or more';
  if (form.sortOrder === '' || !Number.isInteger(sortOrder) || sortOrder < 0) errors.sortOrder = 'Use a whole number, 0 or more';

  return errors;
}

/** Create / edit modal. Mount it only while open (use a `key`): the form starts from props. */
export default function ZoneFormModal({ zone, onClose }) {
  const isEdit = Boolean(zone);
  const formId = useId();
  const nameRef = useRef(null);

  const [form, setForm] = useState(() => ({
    name: zone?.name ?? '',
    slug: zone?.slug ?? '',
    baseCharge: String(zone?.baseCharge ?? 0),
    perKgCharge: String(zone?.perKgCharge ?? 0),
    freeAbove: zone?.freeAbove != null ? String(zone.freeAbove) : '',
    defaultCourier: zone?.defaultCourier ?? '',
    sortOrder: String(zone?.sortOrder ?? 0),
    isActive: zone?.isActive ?? true,
  }));

  const { errors, setErrors, clearError, saving, submit, close } = useRecordForm({
    queryKey: ZONES_KEY,
    noun: 'shipping zone',
    isEdit,
    onClose,
    save: (payload) => (isEdit ? updateZone(zone.id, payload) : createZone(payload)),
  });

  useEffect(() => {
    nameRef.current?.focus();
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

    const payload = {
      name: form.name.trim(),
      baseCharge: Number(form.baseCharge),
      perKgCharge: Number(form.perKgCharge),
      freeAbove: optionalNumber(form.freeAbove),
      defaultCourier: form.defaultCourier || null,
      sortOrder: Number(form.sortOrder),
      isActive: form.isActive,
    };

    // Empty slug on create = generated from the name. On edit the slug is sent only when it was changed,
    // so a migrated zone keeps its original slug untouched.
    const slug = form.slug.trim();
    if (slug && (!isEdit || slug !== zone.slug)) payload.slug = slug;

    submit(payload);
  };

  return (
    <Modal
      open
      onClose={close}
      title={isEdit ? 'Edit shipping zone' : 'Add shipping zone'}
      description={isEdit ? zone.name : 'Delivery charge rules for one area.'}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={close} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form={formId} size="sm" loading={saving}>
            {isEdit ? 'Save changes' : 'Create zone'}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={onSubmit} noValidate className="space-y-4">
        <Field label="Name" required name="name" htmlFor={`${formId}-name`} error={errors.name}>
          <TextInput
            ref={nameRef}
            id={`${formId}-name`}
            value={form.name}
            maxLength={255}
            placeholder="Inside Dhaka"
            error={errors.name}
            onChange={(event) => set('name', event.target.value)}
          />
        </Field>

        <Field
          label="Slug"
          name="slug"
          htmlFor={`${formId}-slug`}
          error={errors.slug}
          hint={isEdit ? 'Other parts of the system may refer to this value. Change it with care.' : 'Leave empty to generate it from the name.'}
        >
          <TextInput
            id={`${formId}-slug`}
            value={form.slug}
            maxLength={255}
            inputClassName="font-mono"
            error={errors.slug}
            onChange={(event) => set('slug', event.target.value)}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Base charge" required name="baseCharge" htmlFor={`${formId}-base`} error={errors.baseCharge}>
            <TextInput
              id={`${formId}-base`}
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={form.baseCharge}
              prefix="৳"
              error={errors.baseCharge}
              onChange={(event) => set('baseCharge', event.target.value)}
            />
          </Field>

          <Field label="Extra per kg" required name="perKgCharge" htmlFor={`${formId}-perkg`} error={errors.perKgCharge} hint="Added for every kg of parcel weight.">
            <TextInput
              id={`${formId}-perkg`}
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={form.perKgCharge}
              prefix="৳"
              error={errors.perKgCharge}
              onChange={(event) => set('perKgCharge', event.target.value)}
            />
          </Field>
        </div>

        <Field
          label="Free shipping above"
          name="freeAbove"
          htmlFor={`${formId}-free`}
          error={errors.freeAbove}
          hint="Cart subtotal (before coupons) that makes delivery free. Leave empty for never."
        >
          <TextInput
            id={`${formId}-free`}
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            value={form.freeAbove}
            prefix="৳"
            error={errors.freeAbove}
            onChange={(event) => set('freeAbove', event.target.value)}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Suggested courier" name="defaultCourier" htmlFor={`${formId}-courier`} error={errors.defaultCourier}>
            <SelectInput
              id={`${formId}-courier`}
              options={COURIER_OPTIONS}
              value={form.defaultCourier}
              error={errors.defaultCourier}
              onChange={(event) => set('defaultCourier', event.target.value)}
            />
          </Field>

          <Field label="Order" required name="sortOrder" htmlFor={`${formId}-order`} error={errors.sortOrder} hint="Lower numbers come first.">
            <TextInput
              id={`${formId}-order`}
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              value={form.sortOrder}
              error={errors.sortOrder}
              onChange={(event) => set('sortOrder', event.target.value)}
            />
          </Field>
        </div>

        <div className="rounded-md border border-slate-200 p-3">
          <ToggleRow label="Active" description="Inactive zones cannot be chosen at checkout." checked={form.isActive} onChange={(value) => set('isActive', value)} />
        </div>
      </form>
    </Modal>
  );
}