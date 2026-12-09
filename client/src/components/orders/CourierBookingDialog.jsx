import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  applyOrderUpdate,
  bookCourier,
  carrybeeKey,
  courierOptionsKey,
  fetchCarrybeeAreas,
  fetchCarrybeeZones,
  fetchCourierOptions,
} from '@/api/courier';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import { Field, SelectInput, TextInput } from '@/components/ui/fields';
import { useToast } from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';
import { formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';

const INITIAL = {
  courier: 'steadfast',
  districtName: '',
  thanaName: '',
  cityId: '',
  zoneId: '',
  areaId: '',
  storeId: '',
  deliveryType: '1',
  weightGrams: '',
};

const COURIER_LABELS = { steadfast: 'Steadfast', carrybee: 'Carrybee' };

export default function CourierBookingDialog({ order, open, onClose }) {
  const queryClient = useQueryClient();
  const toast = useToast();

  const [form, setForm] = useState(INITIAL);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');

  const set = (changes) => {
    setForm((current) => ({ ...current, ...changes }));
    setErrors({});
  };

  const optionsQuery = useQuery({
    queryKey: courierOptionsKey(order.id),
    queryFn: () => fetchCourierOptions(order.id),
    enabled: open,
    staleTime: 0,
  });
  const options = optionsQuery.data;

  useEffect(() => {
    if (!open) return;
    setForm(INITIAL);
    setErrors({});
    setFormError('');
  }, [open]);

  // Defaults that depend on what the server returned (weight, default store).
  useEffect(() => {
    if (!open || !options || options.booked) return;
    setForm((current) => ({
      ...current,
      weightGrams: current.weightGrams || String(options.suggestedWeightGrams ?? ''),
      storeId: current.storeId || options.carrybee?.defaultStoreId || '',
    }));
  }, [open, options]);

  const isCarrybee = form.courier === 'carrybee';

  const zonesQuery = useQuery({
    queryKey: carrybeeKey('zones', form.cityId),
    queryFn: () => fetchCarrybeeZones(form.cityId),
    enabled: open && isCarrybee && Boolean(form.cityId),
    staleTime: 5 * 60_000,
  });

  const areasQuery = useQuery({
    queryKey: carrybeeKey('areas', form.cityId, form.zoneId),
    queryFn: () => fetchCarrybeeAreas(form.cityId, form.zoneId),
    enabled: open && isCarrybee && Boolean(form.cityId) && Boolean(form.zoneId),
    staleTime: 5 * 60_000,
  });

  const mutation = useMutation({
    mutationFn: (payload) => bookCourier(order.id, payload),
    onSuccess: ({ order: updated, message }) => {
      applyOrderUpdate(queryClient, updated);
      toast.success(message);
      onClose();
    },
    onError: (error) => {
      const parsed = parseApiError(error, 'Booking failed.');
      setErrors(parsed.fieldErrors);
      setFormError(Object.keys(parsed.fieldErrors).length === 0 ? parsed.message : '');
    },
  });

  const districts = options?.steadfast?.districts ?? [];
  const thanas = districts.find((district) => district.name === form.districtName)?.thanas ?? [];
  const carrybee = options?.carrybee;

  const submit = (event) => {
    event.preventDefault();
    setFormError('');

    const found = {};
    if (isCarrybee) {
      if (!form.cityId) found.cityId = 'Select a city';
      if (!form.zoneId) found.zoneId = 'Select a zone';
      if (!form.storeId) found.storeId = 'Select a pickup store';
      if (!form.weightGrams) found.weightGrams = 'Enter the parcel weight';
    } else {
      if (!form.districtName) found.districtName = 'Select a district';
      if (!form.thanaName) found.thanaName = 'Select a thana';
    }

    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const payload = { courier: form.courier };

    if (isCarrybee) {
      payload.cityId = Number(form.cityId);
      payload.zoneId = Number(form.zoneId);
      if (form.areaId) payload.areaId = Number(form.areaId);
      payload.storeId = form.storeId;
      payload.deliveryType = Number(form.deliveryType);
      payload.weightGrams = Number(form.weightGrams);
    } else {
      payload.districtName = form.districtName;
      payload.thanaName = form.thanaName;
    }

    mutation.mutate(payload);
  };

  const loading = optionsQuery.isPending;
  const ready = Boolean(options) && !options.booked;

  return (
    <Modal
      open={open}
      onClose={mutation.isPending ? () => {} : onClose}
      size="lg"
      title="Book a courier"
      description={`Order #${order.orderNumber}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="courier-form" loading={mutation.isPending} disabled={!ready}>
            {mutation.isPending ? 'Booking…' : `Book with ${COURIER_LABELS[form.courier]}`}
          </Button>
        </>
      }
    >
      {loading && <p className="py-8 text-center text-sm text-slate-500">Loading courier options…</p>}

      {optionsQuery.isError && (
        <Alert variant="error">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{parseApiError(optionsQuery.error, 'Could not load the courier options.').message}</span>
            <Button variant="secondary" size="sm" onClick={() => optionsQuery.refetch()}>
              Try again
            </Button>
          </div>
        </Alert>
      )}

      {options?.booked && (
        <Alert variant="info">This order is already booked with {COURIER_LABELS[options.courier?.name] ?? options.courier?.name}.</Alert>
      )}

      {ready && (
        <form id="courier-form" onSubmit={submit} noValidate className="space-y-4">
          {formError && <Alert variant="error">{formError}</Alert>}
          {options.warnings.map((warning) => (
            <Alert key={warning} variant="info">
              {warning}
            </Alert>
          ))}

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm">
            <p className="font-semibold text-slate-900">{options.destination.name}</p>
            <p className="text-slate-600">{options.destination.phone ?? 'No phone'}</p>
            <p className="mt-0.5 text-slate-600">{options.destination.address || 'No address'}</p>
            <p className="mt-1.5 text-xs font-semibold text-slate-700">
              {options.destination.payment === 'cod' ? `Collect ${formatMoney(options.destination.codAmount)} (COD)` : 'Prepaid, nothing to collect'}
            </p>
          </div>

          <fieldset>
            <legend className="mb-2 text-xs font-semibold text-slate-700">Courier</legend>
            <div className="grid grid-cols-2 gap-2">
              {options.couriers.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={form.courier === item.key}
                  onClick={() => set({ courier: item.key })}
                  className={cn(
                    'rounded-lg border px-3 py-2.5 text-sm font-semibold transition',
                    form.courier === item.key
                      ? 'border-primary-600 bg-primary-50 text-primary-800'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </fieldset>

          {!isCarrybee && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="District" required htmlFor="cb-district" error={errors.districtName}>
                <SelectInput
                  id="cb-district"
                  value={form.districtName}
                  error={errors.districtName}
                  onChange={(event) => set({ districtName: event.target.value, thanaName: '' })}
                >
                  <option value="">Select district</option>
                  {districts.map((district) => (
                    <option key={district.name} value={district.name}>
                      {district.name}
                    </option>
                  ))}
                </SelectInput>
              </Field>

              <Field label="Thana" required htmlFor="cb-thana" error={errors.thanaName}>
                <SelectInput
                  id="cb-thana"
                  value={form.thanaName}
                  error={errors.thanaName}
                  disabled={!form.districtName}
                  onChange={(event) => set({ thanaName: event.target.value })}
                >
                  <option value="">Select thana</option>
                  {thanas.map((thana) => (
                    <option key={thana} value={thana}>
                      {thana}
                    </option>
                  ))}
                </SelectInput>
              </Field>
            </div>
          )}

          {isCarrybee && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Pickup store" required htmlFor="cb-store" error={errors.storeId}>
                <SelectInput id="cb-store" value={form.storeId} error={errors.storeId} onChange={(event) => set({ storeId: event.target.value })}>
                  <option value="">Select store</option>
                  {(carrybee?.stores ?? []).map((store) => (
                    <option key={store.id} value={store.id}>
                      {store.name}
                    </option>
                  ))}
                </SelectInput>
              </Field>

              <Field label="Delivery type" htmlFor="cb-type">
                <SelectInput id="cb-type" value={form.deliveryType} onChange={(event) => set({ deliveryType: event.target.value })}>
                  {(carrybee?.deliveryTypes ?? []).map((type) => (
                    <option key={type.id} value={type.id}>
                      {type.label}
                    </option>
                  ))}
                </SelectInput>
              </Field>

              <Field label="City" required htmlFor="cb-city" error={errors.cityId}>
                <SelectInput
                  id="cb-city"
                  value={form.cityId}
                  error={errors.cityId}
                  onChange={(event) => set({ cityId: event.target.value, zoneId: '', areaId: '' })}
                >
                  <option value="">Select city</option>
                  {(carrybee?.cities ?? []).map((city) => (
                    <option key={city.id} value={city.id}>
                      {city.name}
                    </option>
                  ))}
                </SelectInput>
              </Field>

              <Field label="Zone" required htmlFor="cb-zone" error={errors.zoneId}>
                <SelectInput
                  id="cb-zone"
                  value={form.zoneId}
                  error={errors.zoneId}
                  disabled={!form.cityId || zonesQuery.isPending}
                  onChange={(event) => set({ zoneId: event.target.value, areaId: '' })}
                >
                  <option value="">{zonesQuery.isFetching ? 'Loading…' : 'Select zone'}</option>
                  {(zonesQuery.data ?? []).map((zone) => (
                    <option key={zone.id} value={zone.id}>
                      {zone.name}
                    </option>
                  ))}
                </SelectInput>
              </Field>

              <Field label="Area (optional)" htmlFor="cb-area" error={errors.areaId}>
                <SelectInput
                  id="cb-area"
                  value={form.areaId}
                  error={errors.areaId}
                  disabled={!form.zoneId || areasQuery.isPending}
                  onChange={(event) => set({ areaId: event.target.value })}
                >
                  <option value="">{areasQuery.isFetching ? 'Loading…' : 'Select area'}</option>
                  {(areasQuery.data ?? []).map((area) => (
                    <option key={area.id} value={area.id}>
                      {area.name}
                    </option>
                  ))}
                </SelectInput>
              </Field>

              <Field
                label="Parcel weight"
                required
                htmlFor="cb-weight"
                error={errors.weightGrams}
                hint={
                  options.weightMissing
                    ? 'Some products have no weight set, so this is an estimate.'
                    : `Between ${options.limits.weightMinGrams} and ${options.limits.weightMaxGrams.toLocaleString('en-US')} g`
                }
              >
                <TextInput
                  id="cb-weight"
                  type="number"
                  min={options.limits.weightMinGrams}
                  max={options.limits.weightMaxGrams}
                  suffix="g"
                  value={form.weightGrams}
                  error={errors.weightGrams}
                  onChange={(event) => set({ weightGrams: event.target.value })}
                />
              </Field>
            </div>
          )}
        </form>
      )}
    </Modal>
  );
}