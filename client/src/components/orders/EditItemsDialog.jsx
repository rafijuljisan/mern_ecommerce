import { useEffect, useMemo, useState } from 'react';
import { updateItems } from '@/api/orderActions';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import { TextInput } from '@/components/ui/fields';
import { useOrderAction } from '@/hooks/useOrderAction';
import { formatMoney } from '@/lib/format';

const fromOrder = (order) =>
  Object.fromEntries(order.items.map((item) => [item.id, { quantity: String(item.quantity), unitPrice: String(item.unitPrice) }]));

export default function EditItemsDialog({ order, open, onClose }) {
  const [edits, setEdits] = useState(() => fromOrder(order));
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!open) return;
    setEdits(fromOrder(order));
    setFormError('');
  }, [open, order]);

  const mutation = useOrderAction((items) => updateItems(order.id, items), {
    fallback: 'Could not update the items.',
    onDone: onClose,
    onFail: (parsed) => setFormError(Object.values(parsed.fieldErrors)[0] ?? parsed.message),
  });

  const setField = (id, key, value) => {
    setEdits((current) => ({ ...current, [id]: { ...current[id], [key]: value } }));
    setFormError('');
  };

  // An existing discount (e.g. a coupon) is kept, exactly like the server does.
  const preview = useMemo(() => {
    const existingDiscount = Math.max(0, Number(order.subtotal) + Number(order.shippingCost) - Number(order.total));
    const subtotal = order.items.reduce((sum, item) => {
      const edit = edits[item.id];
      return sum + (Number(edit?.quantity) || 0) * (Number(edit?.unitPrice) || 0);
    }, 0);

    return { subtotal, total: Math.max(0, subtotal + Number(order.shippingCost) - existingDiscount) };
  }, [edits, order]);

  const submit = (event) => {
    event.preventDefault();

    const items = [];
    for (const item of order.items) {
      const edit = edits[item.id];
      const quantity = Number(edit.quantity);
      const unitPrice = Number(edit.unitPrice);

      if (!Number.isInteger(quantity) || quantity < 1) {
        setFormError(`Quantity for "${item.productName}" must be a whole number of at least 1.`);
        return;
      }
      if (edit.unitPrice === '' || !Number.isFinite(unitPrice) || unitPrice < 0) {
        setFormError(`Price for "${item.productName}" must be a number of 0 or more.`);
        return;
      }
      items.push({ id: item.id, quantity, unitPrice });
    }

    setFormError('');
    mutation.mutate(items);
  };

  return (
    <Modal
      open={open}
      onClose={mutation.isPending ? () => {} : onClose}
      size="lg"
      title="Edit items"
      description="Quantity changes adjust stock. Price changes apply to this order only."
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="items-form" loading={mutation.isPending}>
            Save items
          </Button>
        </>
      }
    >
      <form id="items-form" onSubmit={submit} noValidate className="space-y-4">
        {formError && <Alert variant="error">{formError}</Alert>}

        <div className="overflow-x-auto">
          <table className="min-w-full text-left">
            <thead className="border-b border-slate-100">
              <tr>
                {['Product', 'Price', 'Qty', 'Subtotal'].map((header, index) => (
                  <th key={header} className={`py-2 text-[11px] font-bold uppercase tracking-wider text-slate-400 ${index > 0 ? 'pl-3 text-right' : ''}`}>
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {order.items.map((item) => {
                const edit = edits[item.id] ?? { quantity: '', unitPrice: '' };
                const line = (Number(edit.quantity) || 0) * (Number(edit.unitPrice) || 0);

                return (
                  <tr key={item.id}>
                    <td className="py-2.5 pr-3">
                      <p className="text-sm font-semibold text-slate-900">{item.productName}</p>
                      {item.variantName && <p className="text-xs text-slate-500">{item.variantName}</p>}
                    </td>
                    <td className="w-28 py-2.5 pl-3">
                      <TextInput
                        type="number"
                        min={0}
                        step="0.01"
                        size="sm"
                        aria-label={`Price for ${item.productName}`}
                        value={edit.unitPrice}
                        onChange={(event) => setField(item.id, 'unitPrice', event.target.value)}
                      />
                    </td>
                    <td className="w-20 py-2.5 pl-3">
                      <TextInput
                        type="number"
                        min={1}
                        max={9999}
                        size="sm"
                        aria-label={`Quantity for ${item.productName}`}
                        value={edit.quantity}
                        onChange={(event) => setField(item.id, 'quantity', event.target.value)}
                      />
                    </td>
                    <td className="whitespace-nowrap py-2.5 pl-3 text-right text-sm font-semibold text-slate-900">{formatMoney(line)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <dl className="ml-auto w-full max-w-xs space-y-1 text-sm">
          <div className="flex justify-between text-slate-600">
            <dt>Subtotal</dt>
            <dd className="font-medium text-slate-800">{formatMoney(preview.subtotal)}</dd>
          </div>
          <div className="flex justify-between text-slate-600">
            <dt>Shipping</dt>
            <dd className="font-medium text-slate-800">{formatMoney(order.shippingCost)}</dd>
          </div>
          <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
            <dt>New total</dt>
            <dd className="text-primary-600">{formatMoney(preview.total)}</dd>
          </div>
        </dl>
      </form>
    </Modal>
  );
}