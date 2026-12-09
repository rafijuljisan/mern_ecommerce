import { useCallback, useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Plus, RefreshCw, TicketPercent } from 'lucide-react';
import { COUPONS_KEY, deleteCoupon, fetchCoupons, updateCoupon } from '@/api/coupons';
import CouponFormModal from '@/components/coupons/CouponFormModal';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import PageHeader from '@/components/ui/PageHeader';
import Pagination from '@/components/ui/Pagination';
import SearchInput from '@/components/ui/SearchInput';
import { EmptyState } from '@/components/ui/TableParts';
import { SelectInput } from '@/components/ui/fields';
import CouponsTable from '@/components/coupons/CouponsTable';
import { COUPON_STATUS_FILTER, COUPON_TYPE_FILTER } from '@/config/coupons';
import { PAGE_SIZES } from '@/config/orders';
import { useAuth } from '@/hooks/useAuth';
import { useCrudActions } from '@/hooks/useCrudActions';
import { usePageTitle } from '@/hooks/usePageTitle';
import { parseApiError } from '@/lib/errors';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

const NO_FILTERS = { search: '', type: '', isActive: '' };
const EMPTY = [];

export default function CouponsPage() {
  usePageTitle('Coupons');

  const { can } = useAuth();
  const canCreate = can('coupons.create');
  const canEdit = can('coupons.edit');
  const canDelete = can('coupons.delete');

  const [filters, setFilters] = useState(NO_FILTERS);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(PAGE_SIZES[0]);

  const params = useMemo(
    () => ({
      page,
      limit,
      search: filters.search || undefined,
      type: filters.type || undefined,
      isActive: filters.isActive || undefined,
    }),
    [page, limit, filters]
  );

  const listQuery = useQuery({
    queryKey: [...COUPONS_KEY, params],
    queryFn: () => fetchCoupons(params),
    placeholderData: keepPreviousData,
  });

  const actions = useCrudActions({ queryKey: COUPONS_KEY, update: updateCoupon, remove: deleteCoupon, noun: 'coupon' });

  const items = listQuery.data?.items ?? EMPTY;
  const meta = listQuery.data?.meta;
  const hasFilters = Object.values(filters).some(Boolean);

  const patchFilters = useCallback((changes) => {
    setFilters((current) => ({ ...current, ...changes }));
    setPage(1);
  }, []);

  const commitSearch = useCallback((search) => patchFilters({ search }), [patchFilters]);

  // Deleting the last row of the last page leaves an empty page: step back.
  useEffect(() => {
    if (meta && page > meta.totalPages) setPage(meta.totalPages);
  }, [meta, page]);

  const goToPage = (next) => {
    setPage(next);
    document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="space-y-3">
      <PageHeader
        title="Coupons"
        subtitle={
          meta
            ? `${formatNumber(meta.total)} coupon${meta.total === 1 ? '' : 's'}${hasFilters ? ' match your filters' : ''}.`
            : 'Discount codes for checkout.'
        }
      >
        <Button variant="secondary" size="sm" onClick={() => listQuery.refetch()} disabled={listQuery.isFetching} aria-label="Refresh coupons">
          <RefreshCw className={cn('size-4', listQuery.isFetching && 'animate-spin')} aria-hidden="true" />
        </Button>

        {canCreate && (
          <Button size="sm" onClick={() => actions.openEditor({})}>
            <Plus className="size-4" aria-hidden="true" />
            Add coupon
          </Button>
        )}
      </PageHeader>

      <div className="flex flex-wrap items-center gap-2">
        <SearchInput value={filters.search} onCommit={commitSearch} placeholder="Search by code…" />
        <SelectInput className="w-36" aria-label="Type" options={COUPON_TYPE_FILTER} value={filters.type} onChange={(e) => patchFilters({ type: e.target.value })} />
        <SelectInput className="w-36" aria-label="Status" options={COUPON_STATUS_FILTER} value={filters.isActive} onChange={(e) => patchFilters({ isActive: e.target.value })} />

        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setFilters(NO_FILTERS);
              setPage(1);
            }}
            className="text-xs font-semibold text-slate-500 transition hover:text-slate-800"
          >
            Clear filters
          </button>
        )}
      </div>

      {listQuery.isError && !listQuery.data ? (
        <Alert variant="error">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{parseApiError(listQuery.error, 'Could not load coupons.').message}</span>
            <Button variant="secondary" size="sm" onClick={() => listQuery.refetch()}>
              Try again
            </Button>
          </div>
        </Alert>
      ) : (
        <div className="overflow-hidden rounded-md border border-slate-200 bg-white">
          {!listQuery.isPending && items.length === 0 ? (
            <EmptyState
              icon={TicketPercent}
              title={hasFilters ? 'No coupons match these filters' : 'No coupons yet'}
              text={hasFilters ? 'Try removing a filter or searching for another code.' : 'Create a code to offer customers a discount.'}
            >
              {hasFilters ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setFilters(NO_FILTERS);
                    setPage(1);
                  }}
                >
                  Clear filters
                </Button>
              ) : (
                canCreate && (
                  <Button size="sm" onClick={() => actions.openEditor({})}>
                    <Plus className="size-4" aria-hidden="true" />
                    Add coupon
                  </Button>
                )
              )}
            </EmptyState>
          ) : (
            <>
              <CouponsTable
                coupons={items}
                loading={listQuery.isPending}
                dimmed={listQuery.isPlaceholderData}
                canEdit={canEdit}
                canDelete={canDelete}
                isPending={actions.isPending}
                onToggle={actions.toggle}
                onEdit={(coupon) => actions.openEditor({ record: coupon })}
                onDelete={actions.askDelete}
              />

              {meta && (
                <Pagination
                  page={meta.page}
                  totalPages={meta.totalPages}
                  total={meta.total}
                  limit={limit}
                  onPage={goToPage}
                  onLimit={(next) => {
                    setLimit(next);
                    setPage(1);
                  }}
                />
              )}
            </>
          )}
        </div>
      )}

      {actions.editor && (
        <CouponFormModal key={actions.editor.record?.id ?? 'new'} coupon={actions.editor.record} onClose={actions.closeEditor} />
      )}

      <ConfirmDialog
        open={Boolean(actions.confirm)}
        danger
        loading={actions.deleting}
        title="Delete coupon?"
        message={actions.confirm ? `Coupon ${actions.confirm.code} will be permanently deleted. Existing orders are not affected.` : ''}
        confirmLabel="Delete"
        onClose={actions.closeConfirm}
        onConfirm={actions.confirmDelete}
      />
    </div>
  );
}