import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Trash2 } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ORDERS_KEY } from '@/api/orders';
import { INCOMPLETE_KEY, fetchIncompleteOne, incompleteOneKey } from '@/api/incomplete';
import {
  FORM_OPTIONS_KEY,
  confirmIncompleteOrder,
  createOrder,
  fetchFormOptions,
  fetchReorderDraft,
  quoteShipping,
  reorderKey,
} from '@/api/orderCreate';
import ProductPicker from '@/components/orders/ProductPicker';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Field, SelectInput, TextArea, TextInput } from '@/components/ui/fields';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useToast } from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';
import { formatMoney } from '@/lib/format';

const OBJECT_ID = /^[a-f0-9]{24}$/i;

const EMPTY_FORM = {
  name: '',
  phone: '',
  email: '',
  address: '',
  city: '',
  postal: '',
  notes: '',
  zoneId: '',
  paymentMethod: 'cod',
  trafficSource: 'messenger',
  shippingCost: '0',
  discount: '0',
};

let lineCounter = 0;
const toLine = (item) => ({
  key: `line-${(lineCounter += 1)}`,
  productId: item.productId ?? null,
  variantId: item.variantId ?? null,
  name: item.name,
  variant: item.variant ?? null,
  price: String(item.price ?? 0),
  quantity: String(item.quantity ?? 1),
});

/** Cart lines of an incomplete order. Ids that are not Mongo ids (old Laravel rows) are dropped. */
function leadLines(items = []) {
  return items
    .filter((item) => item && typeof item === 'object')
    .map((item) => {
      const productId = String(item.productId ?? item.product_id ?? '');
      const variantId = String(item.variantId ?? item.variant_id ?? '');
      return toLine({
        productId: OBJECT_ID.test(productId) ? productId : null,
        variantId: OBJECT_ID.test(variantId) ? variantId : null,
        name: String(item.name ?? 'Unknown product'),
        variant: item.variant && typeof item.variant !== 'object' ? String(item.variant) : null,
        price: Number(item.price ?? 0),
        quantity: Math.max(1, parseInt(item.quantity ?? 1, 10) || 1),
      });
    });
}

const numberOf = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0);
const quantityOf = (value) => Math.max(1, parseInt(value, 10) || 1);

const signatureOf = (zoneId, lines) => JSON.stringify([zoneId, lines.map((l) => [l.productId, numberOf(l.price), quantityOf(l.quantity)])]);

export default function OrderCreatePage() {
  const [params] = useSearchParams();
  const reorderId = params.get('reorder');
  const incompleteId = params.get('incomplete');
  const mode = incompleteId ? 'incomplete' : reorderId ? 'reorder' : 'manual';

  const title = { manual: 'Create order', reorder: 'Duplicate order', incomplete: 'Confirm incomplete order' }[mode];
  usePageTitle(title);

  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();

  const [form, setForm] = useState(EMPTY_FORM);
  const [lines, setLines] = useState([]);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [notices, setNotices] = useState([]);

  const initialised = useRef(false);
  const quotedFor = useRef(null);

  const optionsQuery = useQuery({ queryKey: FORM_OPTIONS_KEY, queryFn: fetchFormOptions, staleTime: 5 * 60_000 });
  const options = optionsQuery.data;

  const draftQuery = useQuery({
    queryKey: mode === 'reorder' ? reorderKey(reorderId) : incompleteOneKey(incompleteId),
    queryFn: () => (mode === 'reorder' ? fetchReorderDraft(reorderId) : fetchIncompleteOne(incompleteId)),
    enabled: mode !== 'manual',
    retry: false,
    staleTime: 0,
    gcTime: 0,
  });

  // Fill the form once, when everything it needs has loaded.
  useEffect(() => {
    if (initialised.current || !options) return;
    if (mode !== 'manual' && !draftQuery.data) return;

    initialised.current = true;
    const base = { ...EMPTY_FORM };

    if (mode === 'manual') {
      setForm({ ...base, zoneId: options.defaultZoneId ?? '' });
      return;
    }

    if (mode === 'reorder') {
      const { draft, warnings } = draftQuery.data;
      const initialLines = draft.items.map(toLine);

      setForm({
        ...base,
        name: draft.name,
        phone: draft.phone,
        email: draft.email,
        address: draft.address,
        city: draft.city,
        postal: draft.postal,
        notes: draft.notes,
        zoneId: draft.zoneId ?? '',
        paymentMethod: draft.paymentMethod,
        trafficSource: draft.trafficSource ?? 'messenger',
        shippingCost: String(draft.shippingCost ?? 0),
        discount: String(draft.discount ?? 0),
      });
      setLines(initialLines);
      setNotices(warnings);
      // The server already quoted the shipping for these lines.
      quotedFor.current = signatureOf(draft.zoneId ?? '', initialLines);
      return;
    }

    const lead = draftQuery.data;
    const initialLines = leadLines(lead.items);
    const zoneId = lead.zoneId ?? '';

    setForm({
      ...base,
      name: lead.name ?? '',
      phone: lead.phone ?? '',
      email: lead.email ?? '',
      address: lead.address ?? '',
      city: lead.city ?? '',
      postal: lead.postalCode ?? '',
      zoneId,
      shippingCost: String(lead.shippingCost ?? 0),
      discount: String(lead.discount ?? 0),
    });
    setLines(initialLines);
    // Keep what the customer saw; only quote when the lead recorded no shipping cost.
    if (lead.shippingCost != null) quotedFor.current = signatureOf(zoneId, initialLines);
  }, [options, mode, draftQuery.data]);

  const ready = initialised.current;
  const signature = useMemo(() => signatureOf(form.zoneId, lines), [form.zoneId, lines]);

  // Recalculate shipping when the zone or the lines change (400 ms after the last change).
  useEffect(() => {
    if (!ready || !form.zoneId || lines.length === 0 || quotedFor.current === signature) return undefined;

    const timer = setTimeout(async () => {
      try {
        const cost = await quoteShipping({
          zoneId: form.zoneId,
          items: lines.map((l) => ({ productId: l.productId ?? undefined, price: numberOf(l.price), quantity: quantityOf(l.quantity) })),
        });
        quotedFor.current = signature;
        setForm((current) => ({ ...current, shippingCost: String(cost) }));
      } catch {
        // Staff can still type the shipping cost by hand.
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [ready, signature, form.zoneId, lines]);

  const subtotal = lines.reduce((sum, l) => sum + numberOf(l.price) * quantityOf(l.quantity), 0);
  const total = Math.max(0, subtotal + numberOf(form.shippingCost) - numberOf(form.discount));

  const set = (key) => (event) => {
    setForm((current) => ({ ...current, [key]: event.target.value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const setLine = (key, changes) => setLines((current) => current.map((l) => (l.key === key ? { ...l, ...changes } : l)));
  const removeLine = (key) => setLines((current) => current.filter((l) => l.key !== key));

  const addProduct = (product) => {
    setErrors((current) => ({ ...current, items: undefined }));
    setLines((current) => {
      const existing = current.find((l) => l.productId === product.id && !l.variant);
      if (existing) return current.map((l) => (l === existing ? { ...l, quantity: String(quantityOf(l.quantity) + 1) } : l));

      return [...current, toLine({ productId: product.id, name: product.name, price: product.price, quantity: 1 })];
    });
  };

  const mutation = useMutation({
    mutationFn: (payload) => (mode === 'incomplete' ? confirmIncompleteOrder(incompleteId, payload) : createOrder(payload)),
    onSuccess: ({ order, message, warnings }) => {
      queryClient.invalidateQueries({ queryKey: ORDERS_KEY });
      queryClient.invalidateQueries({ queryKey: INCOMPLETE_KEY });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
      toast.success(message ?? 'Order created.');
      warnings.forEach((warning) => toast.error(warning));
      navigate(`/orders/${order.id}`);
    },
    onError: (error) => {
      const parsed = parseApiError(error, 'Could not create the order.');
      setErrors(parsed.fieldErrors);
      const details = Object.values(parsed.fieldErrors);
      setFormError(details.length ? `Please fix: ${[...new Set(details)].join(' · ')}` : parsed.message);
    },
  });

  const submit = (event) => {
    event.preventDefault();
    setFormError('');

    const found = {};
    if (!form.name.trim()) found.name = 'Name is required';
    if (!form.phone.trim()) found.phone = 'Phone is required';
    if (!form.address.trim()) found.address = 'Address is required';
    if (lines.length === 0) found.items = 'Add at least one product';
    if (lines.some((l) => !l.name.trim() || !Number.isInteger(Number(l.quantity)) || Number(l.quantity) < 1 || l.price === '' || numberOf(l.price) < 0)) {
      found.items = 'Every product needs a quantity of at least 1 and a price of 0 or more';
    }
    if (form.shippingCost === '' || numberOf(form.shippingCost) < 0) found.shippingCost = 'Enter the shipping cost (0 or more)';
    if (numberOf(form.discount) > subtotal + numberOf(form.shippingCost)) found.discount = 'Discount cannot exceed the subtotal plus shipping';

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
      zoneId: form.zoneId || null,
      paymentMethod: form.paymentMethod,
      ...(mode !== 'incomplete' ? { trafficSource: form.trafficSource } : {}),
      shippingCost: numberOf(form.shippingCost),
      discount: numberOf(form.discount),
      items: lines.map((l) => ({
        productId: l.productId,
        variantId: l.variantId,
        name: l.name,
        variant: l.variant,
        price: numberOf(l.price),
        quantity: quantityOf(l.quantity),
      })),
    });
  };

  const loadError = optionsQuery.error ?? draftQuery.error;
  const backTo = mode === 'incomplete' ? '/incomplete-orders' : '/orders';

  if (loadError) {
    return (
      <div className="space-y-4">
        <Link to={backTo} className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900">
          <ArrowLeft className="size-4" aria-hidden="true" /> Back
        </Link>
        <Alert variant="error">{parseApiError(loadError, 'Could not load the order form.').message}</Alert>
      </div>
    );
  }

  if (!ready) return <p className="py-16 text-center text-sm text-slate-500">Loading…</p>;

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <Link to={backTo} className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 transition hover:text-slate-900">
        <ArrowLeft className="size-4" aria-hidden="true" /> Back
      </Link>

      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
        <p className="mt-1 text-sm text-slate-500">
          {mode === 'incomplete'
            ? 'Confirm the details with the customer by phone, then create the order. The Purchase event is sent to Meta automatically.'
            : mode === 'reorder'
              ? 'Nothing is saved until you press Create order. Prices come from the current product price.'
              : 'Create an order on behalf of a customer.'}
        </p>
      </div>

      {formError && <Alert variant="error">{formError}</Alert>}
      {notices.map((notice) => (
        <Alert key={notice} variant="info">
          {notice}
        </Alert>
      ))}

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardHeader title="Customer" />
            <div className="grid gap-3 px-5 pb-5 pt-3 sm:grid-cols-2">
              <Field label="Name" required htmlFor="oc-name" error={errors.name}>
                <TextInput id="oc-name" value={form.name} error={errors.name} maxLength={255} onChange={set('name')} />
              </Field>
              <Field label="Phone" required htmlFor="oc-phone" error={errors.phone} hint="11-digit mobile number">
                <TextInput id="oc-phone" value={form.phone} error={errors.phone} maxLength={30} onChange={set('phone')} />
              </Field>
              <Field label="Email" htmlFor="oc-email" error={errors.email} className="sm:col-span-2">
                <TextInput id="oc-email" type="email" value={form.email} error={errors.email} maxLength={255} onChange={set('email')} />
              </Field>
              <Field label="Address" required htmlFor="oc-address" error={errors.address} className="sm:col-span-2">
                <TextArea id="oc-address" rows={2} maxLength={255} value={form.address} error={errors.address} onChange={set('address')} />
              </Field>
              <Field label="City" htmlFor="oc-city" error={errors.city}>
                <TextInput id="oc-city" value={form.city} error={errors.city} maxLength={100} onChange={set('city')} />
              </Field>
              <Field label="Postal code" htmlFor="oc-postal" error={errors.postal}>
                <TextInput id="oc-postal" value={form.postal} error={errors.postal} maxLength={100} onChange={set('postal')} />
              </Field>
              <Field label="Delivery note" htmlFor="oc-notes" error={errors.notes} className="sm:col-span-2">
                <TextArea id="oc-notes" rows={2} maxLength={1000} showCount value={form.notes} error={errors.notes} onChange={set('notes')} />
              </Field>
            </div>
          </Card>

          <Card>
            <CardHeader title="Products" subtitle="Prices and quantities can be edited for this order" />
            <div className="space-y-4 px-5 pb-5 pt-3">
              <ProductPicker onPick={addProduct} />

              {errors.items && (
                <p role="alert" className="text-xs font-medium text-red-600">
                  {errors.items}
                </p>
              )}

              {lines.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500">No products added yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full text-left">
                    <thead className="border-b border-slate-100">
                      <tr>
                        {['Product', 'Price', 'Qty', 'Subtotal', ''].map((header, index) => (
                          <th key={header || 'x'} className={`py-2 text-[11px] font-bold uppercase tracking-wider text-slate-400 ${index > 0 ? 'pl-3 text-right' : ''}`}>
                            {header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {lines.map((line) => (
                        <tr key={line.key}>
                          <td className="py-2.5 pr-3">
                            <p className="text-sm font-semibold text-slate-900">{line.name}</p>
                            {line.variant && <p className="text-xs text-slate-500">{line.variant}</p>}
                          </td>
                          <td className="w-28 py-2.5 pl-3">
                            <TextInput
                              type="number"
                              min={0}
                              step="0.01"
                              size="sm"
                              aria-label={`Price for ${line.name}`}
                              value={line.price}
                              onChange={(event) => setLine(line.key, { price: event.target.value })}
                            />
                          </td>
                          <td className="w-20 py-2.5 pl-3">
                            <TextInput
                              type="number"
                              min={1}
                              max={100}
                              size="sm"
                              aria-label={`Quantity for ${line.name}`}
                              value={line.quantity}
                              onChange={(event) => setLine(line.key, { quantity: event.target.value })}
                            />
                          </td>
                          <td className="whitespace-nowrap py-2.5 pl-3 text-right text-sm font-semibold text-slate-900">
                            {formatMoney(numberOf(line.price) * quantityOf(line.quantity))}
                          </td>
                          <td className="py-2.5 pl-3 text-right">
                            <button
                              type="button"
                              onClick={() => removeLine(line.key)}
                              aria-label={`Remove ${line.name}`}
                              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="size-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Payment & shipping" />
            <div className="space-y-3 px-5 pb-5 pt-3">
              <Field label="Shipping zone" htmlFor="oc-zone" error={errors.zoneId}>
                <SelectInput id="oc-zone" value={form.zoneId} onChange={set('zoneId')}>
                  <option value="">No zone</option>
                  {options.zones.map((zone) => (
                    <option key={zone.id} value={zone.id}>
                      {zone.name}
                    </option>
                  ))}
                </SelectInput>
              </Field>

              <Field label="Payment method" htmlFor="oc-payment" error={errors.paymentMethod}>
                <SelectInput
                  id="oc-payment"
                  value={form.paymentMethod}
                  onChange={set('paymentMethod')}
                  options={options.paymentMethods.map((m) => ({ value: m.key, label: m.label }))}
                />
              </Field>

              {mode !== 'incomplete' && (
                <Field label="Order source" htmlFor="oc-source" error={errors.trafficSource}>
                  <SelectInput id="oc-source" value={form.trafficSource} onChange={set('trafficSource')} options={options.trafficSources} />
                </Field>
              )}

              <Field label="Shipping cost" required htmlFor="oc-shipping" error={errors.shippingCost} hint="Recalculated when the zone or products change">
                <TextInput
                  id="oc-shipping"
                  type="number"
                  min={0}
                  step="0.01"
                  prefix="৳"
                  value={form.shippingCost}
                  error={errors.shippingCost}
                  onChange={set('shippingCost')}
                />
              </Field>

              <Field label="Discount" htmlFor="oc-discount" error={errors.discount}>
                <TextInput id="oc-discount" type="number" min={0} step="0.01" prefix="৳" value={form.discount} error={errors.discount} onChange={set('discount')} />
              </Field>
            </div>
          </Card>

          <Card>
            <CardHeader title="Summary" />
            <dl className="space-y-1.5 px-5 pb-5 pt-3 text-sm">
              <div className="flex justify-between text-slate-600">
                <dt>Subtotal</dt>
                <dd className="font-medium text-slate-800">{formatMoney(subtotal)}</dd>
              </div>
              <div className="flex justify-between text-slate-600">
                <dt>Shipping</dt>
                <dd className="font-medium text-slate-800">{formatMoney(numberOf(form.shippingCost))}</dd>
              </div>
              <div className="flex justify-between text-slate-600">
                <dt>Discount</dt>
                <dd className="font-medium text-slate-800">− {formatMoney(numberOf(form.discount))}</dd>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2.5 text-base font-bold text-slate-900">
                <dt>Total</dt>
                <dd className="text-primary-600">{formatMoney(total)}</dd>
              </div>
            </dl>
            <div className="border-t border-slate-100 px-5 py-4">
              <Button type="submit" className="w-full" loading={mutation.isPending}>
                {mode === 'incomplete' ? 'Confirm order' : 'Create order'}
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </form>
  );
}