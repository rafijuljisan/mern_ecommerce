import { useQuery } from '@tanstack/react-query';
import { MapPinned, Plus, RefreshCw } from 'lucide-react';
import { ZONES_KEY, deleteZone, fetchZones, updateZone } from '@/api/shipping';
import ZoneFormModal from '@/components/shipping/ZoneFormModal';
import ZonesTable from '@/components/shipping/ZonesTable';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import PageHeader from '@/components/ui/PageHeader';
import { EmptyState } from '@/components/ui/TableParts';
import { useAuth } from '@/hooks/useAuth';
import { useCrudActions } from '@/hooks/useCrudActions';
import { usePageTitle } from '@/hooks/usePageTitle';
import { parseApiError } from '@/lib/errors';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

const EMPTY = [];

export default function ShippingZonesPage() {
  usePageTitle('Shipping Zones');

  const { can } = useAuth();
  const canCreate = can('shipping-zone.create');
  const canEdit = can('shipping-zone.edit');
  const canDelete = can('shipping-zone.delete');

  const listQuery = useQuery({ queryKey: ZONES_KEY, queryFn: fetchZones });
  const actions = useCrudActions({ queryKey: ZONES_KEY, update: updateZone, remove: deleteZone, noun: 'shipping zone' });

  const zones = listQuery.data?.items ?? EMPTY;
  const total = listQuery.data?.meta?.total ?? zones.length;
  const activeCount = zones.filter((zone) => zone.isActive).length;

  return (
    <div className="space-y-3">
      <PageHeader
        title="Shipping Zones"
        subtitle={
          listQuery.data
            ? `${formatNumber(total)} zone${total === 1 ? '' : 's'}, ${formatNumber(activeCount)} active. Charge = base charge + weight × per-kg charge.`
            : 'Delivery charges by area.'
        }
      >
        <Button variant="secondary" size="sm" onClick={() => listQuery.refetch()} disabled={listQuery.isFetching} aria-label="Refresh shipping zones">
          <RefreshCw className={cn('size-4', listQuery.isFetching && 'animate-spin')} aria-hidden="true" />
        </Button>

        {canCreate && (
          <Button size="sm" onClick={() => actions.openEditor({})}>
            <Plus className="size-4" aria-hidden="true" />
            Add zone
          </Button>
        )}
      </PageHeader>

      {listQuery.data && total > zones.length && (
        <Alert variant="info">Showing the first {formatNumber(zones.length)} of {formatNumber(total)} zones.</Alert>
      )}

      {listQuery.isError && !listQuery.data ? (
        <Alert variant="error">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{parseApiError(listQuery.error, 'Could not load shipping zones.').message}</span>
            <Button variant="secondary" size="sm" onClick={() => listQuery.refetch()}>
              Try again
            </Button>
          </div>
        </Alert>
      ) : (
        <div className="overflow-hidden rounded-md border border-slate-200 bg-white">
          {!listQuery.isPending && zones.length === 0 ? (
            <EmptyState icon={MapPinned} title="No shipping zones yet" text="Add a zone so customers can see a delivery charge at checkout.">
              {canCreate && (
                <Button size="sm" onClick={() => actions.openEditor({})}>
                  <Plus className="size-4" aria-hidden="true" />
                  Add zone
                </Button>
              )}
            </EmptyState>
          ) : (
            <ZonesTable
              zones={zones}
              loading={listQuery.isPending}
              canEdit={canEdit}
              canDelete={canDelete}
              isPending={actions.isPending}
              onToggle={actions.toggle}
              onEdit={(zone) => actions.openEditor({ record: zone })}
              onDelete={actions.askDelete}
            />
          )}
        </div>
      )}

      {actions.editor && (
        <ZoneFormModal key={actions.editor.record?.id ?? 'new'} zone={actions.editor.record} onClose={actions.closeEditor} />
      )}

      <ConfirmDialog
        open={Boolean(actions.confirm)}
        danger
        loading={actions.deleting}
        title="Delete shipping zone?"
        message={actions.confirm ? `“${actions.confirm.name}” will be permanently deleted. Existing orders keep their own shipping charge.` : ''}
        confirmLabel="Delete"
        onClose={actions.closeConfirm}
        onConfirm={actions.confirmDelete}
      />
    </div>
  );
}