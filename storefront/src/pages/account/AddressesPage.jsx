import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { ADDRESSES_KEY, deleteAddress, fetchAddresses, makeDefaultAddress } from '@/api/account';
import AddressFormModal from '@/components/account/AddressFormModal';
import { ListSkeleton, LoadError } from '@/components/account/QueryStates';
import EmptyState from '@/components/ui/EmptyState';
import LoadingButton from '@/components/ui/LoadingButton';
import Modal from '@/components/ui/Modal';
import useAuth from '@/hooks/useAuth';
import usePageTitle from '@/hooks/usePageTitle';
import useToast from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';

export default function AddressesPage() {
  usePageTitle('My addresses');
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data: addresses, isPending, error, refetch } = useQuery({ queryKey: ADDRESSES_KEY, queryFn: fetchAddresses });

  const [editing, setEditing] = useState(null); // 'new' | an address
  const [removing, setRemoving] = useState(null); // an address

  const refresh = () => queryClient.invalidateQueries({ queryKey: ADDRESSES_KEY });
  const onError = (fallback) => (caught) => toast.error(parseApiError(caught, fallback).message);

  const makeDefault = useMutation({
    mutationFn: makeDefaultAddress,
    onSuccess: () => {
      refresh();
      toast.success('Default address changed.');
    },
    onError: onError('Could not change the default address.'),
  });

  const remove = useMutation({
    mutationFn: deleteAddress,
    onSuccess: () => {
      setRemoving(null);
      refresh();
      toast.success('Address removed.');
    },
    onError: onError('Could not remove the address.'),
  });

  if (isPending) return <ListSkeleton rows={2} height="h-36" />;
  if (error) return <LoadError error={error} onRetry={refetch} fallback="We could not load your addresses." />;

  return (
    <section aria-labelledby="addresses-title">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 id="addresses-title" className="text-lg">
          My addresses
        </h2>
        {addresses.length > 0 && (
          <LoadingButton size="sm" onClick={() => setEditing('new')}>
            <Plus className="size-4" aria-hidden="true" />
            Add address
          </LoadingButton>
        )}
      </div>

      {addresses.length === 0 ? (
        <EmptyState icon={MapPin} title="No saved addresses" text="Save an address to check out faster next time.">
          <LoadingButton onClick={() => setEditing('new')}>
            <Plus className="size-4" aria-hidden="true" />
            Add an address
          </LoadingButton>
        </EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {addresses.map((address) => (
            <li key={address.id} className="sf-panel flex flex-col p-4 sm:p-5">
              <div className="flex items-center gap-2">
                <span className="rounded-pill bg-sunken px-2.5 py-1 text-[11px] font-bold text-ink-soft">{address.label}</span>
                {address.isDefault && (
                  <span className="inline-flex items-center gap-1 rounded-pill bg-accent-100 px-2.5 py-1 text-[11px] font-bold text-accent-ink">
                    <Star className="size-3 fill-current" aria-hidden="true" />
                    Default
                  </span>
                )}
              </div>

              <div className="mt-3 flex-1 text-sm">
                <p className="font-semibold text-ink">{address.recipientName}</p>
                <p className="mt-0.5 text-ink-soft">{address.phone}</p>
                <p className="mt-2 text-ink-soft">
                  {address.address}, {address.city}
                  {address.postalCode ? ` ${address.postalCode}` : ''}
                </p>
              </div>

              <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3">
                <LoadingButton variant="ghost" size="sm" onClick={() => setEditing(address)}>
                  <Pencil className="size-3.5" aria-hidden="true" />
                  Edit
                </LoadingButton>
                {!address.isDefault && (
                  <LoadingButton
                    variant="ghost"
                    size="sm"
                    loading={makeDefault.isPending && makeDefault.variables === address.id}
                    onClick={() => makeDefault.mutate(address.id)}
                  >
                    Make default
                  </LoadingButton>
                )}
                <LoadingButton variant="ghost" size="sm" className="ml-auto" aria-label={`Remove ${address.label} address`} onClick={() => setRemoving(address)}>
                  <Trash2 className="size-3.5" aria-hidden="true" />
                  Remove
                </LoadingButton>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <AddressFormModal
          address={editing === 'new' ? undefined : editing}
          defaults={{ name: user.name, phone: user.phone ?? '' }}
          forceDefault={editing === 'new' && addresses.length === 0}
          onClose={() => setEditing(null)}
        />
      )}

      {removing && (
        <Modal
          size="sm"
          title="Remove this address?"
          description={`${removing.label} · ${removing.address}, ${removing.city}`}
          onClose={() => setRemoving(null)}
          dismissible={!remove.isPending}
          footer={
            <>
              <LoadingButton variant="ghost" size="sm" onClick={() => setRemoving(null)} disabled={remove.isPending}>
                Keep it
              </LoadingButton>
              <LoadingButton variant="danger" size="sm" loading={remove.isPending} onClick={() => remove.mutate(removing.id)}>
                Remove
              </LoadingButton>
            </>
          }
        >
          <p className="text-sm text-ink-soft">This only removes it from your saved addresses. Past orders keep their delivery details.</p>
        </Modal>
      )}
    </section>
  );
}
