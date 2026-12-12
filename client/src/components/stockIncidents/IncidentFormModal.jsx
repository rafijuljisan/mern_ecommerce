import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import {
  STOCK_INCIDENTS_KEY,
  lookupIncidentOrder,
  recordIncident,
  searchIncidentProducts,
} from '@/api/stockIncidents';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import { todayInDhaka } from '@/config/coupons';
import { DEFAULT_TYPE, inputClass, makeToken } from '@/config/stockIncidents';
import { useToast } from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';

const labelClass = 'mb-1 block text-xs font-semibold text-slate-600';

/** Search box for the product that was lost / damaged / given away. onPick(product). */
function ProductSearch({ onPick }) {
  const [text, setText] = useState('');
  const [term, setTerm] = useState('');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setTerm(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text]);

  const query = useQuery({
    queryKey: [...STOCK_INCIDENTS_KEY, 'products', term],
    queryFn: () => searchIncidentProducts(term),
    enabled: open,
    staleTime: 30_000,
  });

  const pick = (product) => {
    onPick(product);
    setText('');
    setTerm('');
    setOpen(false);
  };

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
      <input
        type="search"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        placeholder="Search a product or SKU…"
        aria-label="Search products"
        className={`${inputClass} pl-9`}
      />
      {open && (
        // preventDefault keeps the input focused, so a click on a result is not lost to onBlur.
        <div
          onMouseDown={(event) => event.preventDefault()}
          className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
        >
          {query.isPending && <p className="px-3 py-2.5 text-sm text-slate-500">Searching…</p>}
          {query.isError && <p className="px-3 py-2.5 text-sm text-red-600">Could not search products.</p>}
          {query.data?.length === 0 && <p className="px-3 py-2.5 text-sm text-slate-500">No products found.</p>}
          {query.data?.map((product) => (
            <button
              key={product.id}
              type="button"
              onClick={() => pick(product)}
              className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm transition hover:bg-slate-50"
            >
              <span className="min-w-0 truncate font-medium text-slate-900">{product.name}</span>
              <span className="shrink-0 text-xs text-slate-400">
                {product.variants.length > 0 ? `${product.variants.length} variants` : product.trackStock ? `${product.stockQuantity} on hand` : 'stock not tracked'}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Records one report.
 *   mode 'order' - units of an order lost / damaged by the courier (write-off only)
 *   mode 'stock' - goods lost / damaged by us, or a free sample (taken off stock)
 * `prefillOrder` opens the order form with that order already loaded.
 */
export default function IncidentFormModal({ mode, types, prefillOrder = null, onClose }) {
  const toast = useToast();
  const queryClient = useQueryClient();

  const formTypes = useMemo(() => types.filter((type) => type.kind === mode), [types, mode]);

  const [token] = useState(makeToken);
  const [type, setType] = useState(DEFAULT_TYPE[mode]);
  const [day, setDay] = useState(todayInDhaka);
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');

  // order mode
  const [orderTerm, setOrderTerm] = useState('');
  const [quantities, setQuantities] = useState({});

  // stock mode
  const [product, setProduct] = useState(null);
  const [variantId, setVariantId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [recipient, setRecipient] = useState('');

  const lookup = useMutation({
    mutationFn: lookupIncidentOrder,
    onSuccess: () => setQuantities({}),
  });

  // Opened from an order page (?order=...): load that order straight away.
  useEffect(() => {
    if (mode === 'order' && prefillOrder) lookup.mutate(prefillOrder);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = useMutation({
    mutationFn: recordIncident,
    onSuccess: ({ incidents, duplicate }) => {
      const numbers = incidents.map((incident) => incident.number).join(', ');

      if (duplicate) {
        toast.success(`${numbers} was already recorded.`);
      } else if (mode === 'order') {
        toast.success(`Recorded ${numbers}. The order timeline is updated.`);
      } else {
        toast.success(`Recorded ${numbers}.${incidents.some((incident) => incident.stockAdjusted) ? ' Stock updated.' : ''}`);
      }

      queryClient.invalidateQueries({ queryKey: STOCK_INCIDENTS_KEY });
      onClose();
    },
  });

  const found = lookup.data;
  const selectedVariant = product?.variants.find((variant) => variant.id === variantId) ?? null;
  const stockTarget = selectedVariant ?? (product?.variants.length ? null : product);

  const submit = () => {
    const base = { mode, type, incidentDate: day, reason, note, token };

    if (mode === 'order') {
      save.mutate({
        ...base,
        orderId: found?.order.id,
        lines: (found?.lines ?? [])
          .map((line) => ({ itemId: line.itemId, quantity: Number(quantities[line.itemId]) || 0 }))
          .filter((line) => line.quantity > 0),
      });
      return;
    }

    save.mutate({
      ...base,
      productId: product?.id,
      variantId: variantId || null,
      quantity: Number(quantity) || 0,
      recipientName: recipient,
    });
  };

  const findOrder = () => lookup.mutate(orderTerm);

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={mode === 'order' ? 'Report a lost / damaged parcel' : 'Record lost / damaged stock or a sample'}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" loading={save.isPending} onClick={submit}>
            Record incident
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {save.isError && <Alert variant="error">{parseApiError(save.error, 'Could not record the incident.').message}</Alert>}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="incident-type" className={labelClass}>
              Type
            </label>
            <select id="incident-type" className={inputClass} value={type} onChange={(event) => setType(event.target.value)}>
              {formTypes.map((item) => (
                <option key={item.key} value={item.key}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="incident-date" className={labelClass}>
              Date
            </label>
            <input id="incident-date" type="date" max={todayInDhaka()} className={inputClass} value={day} onChange={(event) => setDay(event.target.value)} />
          </div>

          <div>
            <label htmlFor="incident-reason" className={labelClass}>
              Reason{type === 'sample' ? ' (optional)' : ''}
            </label>
            <input
              id="incident-reason"
              type="text"
              maxLength={255}
              className={inputClass}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder={mode === 'order' ? 'e.g. Courier confirmed lost' : 'e.g. Dropped during packing'}
            />
          </div>
        </div>

        {mode === 'order' ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-end gap-2">
              <div className="min-w-[14rem] flex-1">
                <label htmlFor="incident-order" className={labelClass}>
                  Order no., consignment ID or tracking no.
                </label>
                <input
                  id="incident-order"
                  type="text"
                  className={inputClass}
                  value={orderTerm}
                  onChange={(event) => setOrderTerm(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') findOrder();
                  }}
                />
              </div>
              <Button variant="secondary" size="sm" loading={lookup.isPending} onClick={findOrder}>
                Find order
              </Button>
            </div>

            {lookup.isError && <Alert variant="error">{parseApiError(lookup.error, 'Could not find that order.').message}</Alert>}

            {found && (
              <div className="space-y-3 rounded-xl bg-slate-50 p-4">
                <p className="text-sm font-bold text-slate-900">
                  Order {found.order.orderNumber}{' '}
                  <span className="font-normal text-slate-500">
                    · {found.order.customerName} · {found.order.statusLabel}
                  </span>
                </p>
                <p className="text-xs text-slate-500">
                  Enter how many units of each item were {type === 'courier_lost' ? 'lost' : 'damaged'}. Leave the others empty.
                </p>

                {found.lines.map((line) => (
                  <div key={line.itemId} className="flex items-center gap-3">
                    <span className="min-w-0 flex-1 text-sm text-slate-700">
                      <span className="block truncate">{line.name}</span>
                      <span className="text-xs text-slate-400">up to {line.pending}</span>
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={line.pending}
                      aria-label={`Units of ${line.name}`}
                      className={`${inputClass} w-24`}
                      value={quantities[line.itemId] ?? ''}
                      onChange={(event) => setQuantities((current) => ({ ...current, [line.itemId]: event.target.value }))}
                    />
                  </div>
                ))}

                <p className="text-[11px] text-slate-400">
                  If every unit of the order is written off, it becomes <b>Lost / Damaged</b>. Otherwise its status does not change.
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <label className={labelClass}>Product</label>
              {product ? (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                  <span className="min-w-0 truncate text-sm font-medium text-slate-900">{product.name}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setProduct(null);
                      setVariantId('');
                    }}
                    className="shrink-0 text-xs font-semibold text-primary-600 hover:text-primary-800"
                  >
                    Change
                  </button>
                </div>
              ) : (
                <ProductSearch onPick={setProduct} />
              )}
            </div>

            {product && product.variants.length > 0 && (
              <div>
                <label htmlFor="incident-variant" className={labelClass}>
                  Variant
                </label>
                <select id="incident-variant" className={inputClass} value={variantId} onChange={(event) => setVariantId(event.target.value)}>
                  <option value="">Select a variant</option>
                  {product.variants.map((variant) => (
                    <option key={variant.id} value={variant.id}>
                      {variant.name} — {variant.trackStock ? `${variant.stockQuantity} on hand` : 'stock not tracked'}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="incident-quantity" className={labelClass}>
                  Quantity
                </label>
                <input
                  id="incident-quantity"
                  type="number"
                  min={1}
                  className={inputClass}
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value)}
                />
                {stockTarget && (
                  <p className="mt-1 text-[11px] text-slate-400">
                    {stockTarget.trackStock ? `${stockTarget.stockQuantity} on hand` : 'Stock is not tracked for this item, so only the record is kept.'}
                  </p>
                )}
              </div>

              {type === 'sample' && (
                <div className="sm:col-span-2">
                  <label htmlFor="incident-recipient" className={labelClass}>
                    Given to
                  </label>
                  <input
                    id="incident-recipient"
                    type="text"
                    maxLength={150}
                    className={inputClass}
                    value={recipient}
                    onChange={(event) => setRecipient(event.target.value)}
                    placeholder="Name of the person / influencer"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        <div>
          <label htmlFor="incident-note" className={labelClass}>
            Notes (optional)
          </label>
          <input id="incident-note" type="text" maxLength={1000} className={inputClass} value={note} onChange={(event) => setNote(event.target.value)} />
        </div>
      </div>
    </Modal>
  );
}