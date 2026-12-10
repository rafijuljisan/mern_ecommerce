import { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { BookmarkPlus, MapPin, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { customerKey, deleteCustomerAddress, setDefaultCustomerAddress } from '@/api/customers';
import AddressFormModal from '@/components/customers/AddressFormModal';
import Button from '@/components/ui/Button';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import Panel from '@/components/ui/Panel';
import Tag from '@/components/ui/Tag';
import { addressKey } from '@/config/customers';
import { useToast } from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';

const MAX_ADDRESSES = 20;

function IconButton({ label, onClick, danger, children, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={
        danger
          ? 'rounded p-1 text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50'
          : 'rounded p-1 text-slate-400 transition hover:bg-slate-100 hover:text-primary-600 disabled:opacity-50'
      }
    >
      {children}
    </button>
  );
}

/** Saved addresses (CRUD + default) and delivery addresses found on past orders. */
export default function AddressBook({ customer, canEdit }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [editor, setEditor] = useState(null); // { address } or { prefill }
  const [deleting, setDeleting] = useState(null);

  const refresh = () => queryClient.invalidateQueries({ queryKey: customerKey(customer.id) });

  const makeDefault = useMutation({
    mutationFn: (address) => setDefaultCustomerAddress(customer.id, address.id),
    onSuccess: () => {
      refresh();
      toast.success('Default address updated.');
    },
    onError: (error) => toast.error(parseApiError(error, 'Could not change the default address.').message),
  });

  const remove = useMutation({
    mutationFn: (address) => deleteCustomerAddress(customer.id, address.id),
    onSuccess: () => {
      refresh();
      toast.success('Address deleted.');
      setDeleting(null);
    },
    onError: (error) => {
      toast.error(parseApiError(error, 'Could not delete the address.').message);
      setDeleting(null);
    },
  });

  const saved = customer.addresses;
  const savedKeys = useMemo(() => new Set(saved.map((a) => addressKey(a.address, a.city))), [saved]);
  const unsavedOrderAddresses = customer.orderAddresses.filter((a) => !savedKeys.has(addressKey(a.address, a.city)));
  const full = saved.length >= MAX_ADDRESSES;

  return (
    <Panel
      title="Addresses"
      description={`${saved.length} saved${customer.orderAddresses.length ? ` · ${customer.orderAddresses.length} used on orders` : ''}`}
      action={
        canEdit && (
          <Button size="sm" variant="secondary" disabled={full} title={full ? `At most ${MAX_ADDRESSES} addresses` : undefined} onClick={() => setEditor({})}>
            <Plus className="size-4" aria-hidden="true" />
            Add
          </Button>
        )
      }
    >
      {saved.length === 0 ? (
        <p className="text-sm text-slate-500">No saved addresses.</p>
      ) : (
        <ul className="space-y-2">
          {saved.map((address) => (
            <li key={address.id} className="rounded-md border border-slate-200 p-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 text-sm">
                  <p className="flex flex-wrap items-center gap-1.5">
                    <Tag>{address.label}</Tag>
                    {address.isDefault && <Tag color="green">Default</Tag>}
                    <span className="font-semibold text-slate-900">{address.recipientName}</span>
                  </p>
                  <p className="mt-1 whitespace-pre-line break-words text-slate-700">{address.address}</p>
                  <p className="text-xs text-slate-500">
                    {[address.city, address.postalCode].filter(Boolean).join(' ')} · {address.phone}
                  </p>
                </div>

                {canEdit && (
                  <div className="flex shrink-0 items-center">
                    {!address.isDefault && (
                      <IconButton label="Make default" onClick={() => makeDefault.mutate(address)} disabled={makeDefault.isPending}>
                        <Star className="size-4" aria-hidden="true" />
                      </IconButton>
                    )}
                    <IconButton label="Edit address" onClick={() => setEditor({ address })}>
                      <Pencil className="size-4" aria-hidden="true" />
                    </IconButton>
                    <IconButton label="Delete address" danger onClick={() => setDeleting(address)}>
                      <Trash2 className="size-4" aria-hidden="true" />
                    </IconButton>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {unsavedOrderAddresses.length > 0 && (
        <div className="mt-4 border-t border-slate-100 pt-3">
          <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">From past orders</h3>
          <ul className="space-y-2">
            {unsavedOrderAddresses.map((address) => (
              <li key={addressKey(address.address, address.city)} className="flex items-start justify-between gap-2 text-sm">
                <div className="flex min-w-0 gap-2">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-slate-400" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="break-words text-slate-700">
                      {address.address}
                      {address.city ? `, ${address.city}` : ''}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {address.orders} order{address.orders === 1 ? '' : 's'} · last {formatDateTime(address.lastUsedAt)}
                    </p>
                  </div>
                </div>
                {canEdit && !full && (
                  <IconButton label="Save to address book" onClick={() => setEditor({ prefill: address })}>
                    <BookmarkPlus className="size-4" aria-hidden="true" />
                  </IconButton>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {editor && (
        <AddressFormModal
          key={editor.address?.id ?? 'new'}
          customer={customer}
          address={editor.address}
          prefill={editor.prefill}
          onClose={() => setEditor(null)}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        danger
        loading={remove.isPending}
        title="Delete address?"
        message={deleting ? `"${deleting.address}" will be removed from ${customer.name}'s address book.${deleting.isDefault ? ' Another address becomes the default.' : ''}` : ''}
        confirmLabel="Delete"
        onClose={() => setDeleting(null)}
        onConfirm={() => remove.mutate(deleting)}
      />
    </Panel>
  );
}