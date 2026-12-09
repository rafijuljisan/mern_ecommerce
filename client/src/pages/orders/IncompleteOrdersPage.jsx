import { useCallback, useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, PhoneMissed, RefreshCw } from 'lucide-react';
import {
  INCOMPLETE_LIST_KEY,
  abandonIncompleteOrder,
  deleteIncompleteOrder,
  downloadIncompleteCsv,
  fetchIncompleteOrders,
  updateCallStatus,
} from '@/api/incomplete';
import IncompleteDetailModal from '@/components/orders/IncompleteDetailModal';
import IncompleteOrdersTable from '@/components/orders/IncompleteOrdersTable';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import PageHeader from '@/components/ui/PageHeader';
import Pagination from '@/components/ui/Pagination';
import SearchInput from '@/components/ui/SearchInput';
import { EmptyState } from '@/components/ui/TableParts';
import { SelectInput } from '@/components/ui/fields';
import { CALL_STATUS_FILTER } from '@/config/incomplete';
import { PAGE_SIZES } from '@/config/orders';
import { useAuth } from '@/hooks/useAuth';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useToast } from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

const NO_FILTERS = { search: '', callStatus: '' };
const EMPTY = [];

export default function IncompleteOrdersPage() {
  usePageTitle('Incomplete Orders');

  const { can } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const canEdit = can('orders.edit');

  const [filters, setFilters] = useState(NO_FILTERS);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(PAGE_SIZES[0]);
  const [viewId, setViewId] = useState(null);
  const [confirm, setConfirm] = useState(null); // { kind: 'abandon' | 'delete', order }
  const [exporting, setExporting] = useState(false);

  const filterParams = useMemo(
    () => ({ search: filters.search || undefined, callStatus: filters.callStatus || undefined }),
    [filters]
  );
  const params = useMemo(() => ({ page, limit, ...filterParams }), [page, limit, filterParams]);

  const listQuery = useQuery({
    queryKey: [...INCOMPLETE_LIST_KEY, params],
    queryFn: () => fetchIncompleteOrders(params),
    placeholderData: keepPreviousData,
  });

  const items = listQuery.data?.items ?? EMPTY;
  const meta = listQuery.data?.meta;
  const hasFilters = Boolean(filters.search || filters.callStatus);
  const viewing = viewId ? items.find((item) => item.id === viewId) : null;

  const patchFilters = useCallback((changes) => {
    setFilters((current) => ({ ...current, ...changes }));
    setPage(1);
  }, []);

  const commitSearch = useCallback((search) => patchFilters({ search }), [patchFilters]);
  const clearFilters = () => {
    setFilters(NO_FILTERS);
    setPage(1);
  };

  const closeView = useCallback(() => setViewId(null), []);
  const closeConfirm = useCallback(() => setConfirm(null), []);

  // Removing the last row of the last page leaves an empty page: step back.
  useEffect(() => {
    if (meta && page > meta.totalPages) setPage(meta.totalPages);
  }, [meta, page]);

  const callMutation = useMutation({
    mutationFn: ({ id, status }) => updateCallStatus(id, status),
    onSuccess: (saved) => {
      // Update the row in place so it does not vanish from a filtered list under the user's cursor.
      queryClient.setQueriesData({ queryKey: INCOMPLETE_LIST_KEY }, (old) =>
        old ? { ...old, items: old.items.map((item) => (item.id === saved.id ? saved : item)) } : old
      );
      toast.success(`Status updated: ${saved.callStatus.label}`);
    },
    onError: (error) => toast.error(parseApiError(error, 'Could not save the status.').message),
  });

  const actionMutation = useMutation({
    mutationFn: ({ kind, order }) => (kind === 'delete' ? deleteIncompleteOrder(order.id) : abandonIncompleteOrder(order.id)),
    onSuccess: (_result, { kind }) => {
      toast.success(kind === 'delete' ? 'Incomplete order removed.' : 'Marked as abandoned.');
      setConfirm(null);
      queryClient.invalidateQueries({ queryKey: INCOMPLETE_LIST_KEY });
    },
    onError: (error) => {
      toast.error(parseApiError(error, 'Could not complete the action.').message);
      setConfirm(null);
    },
  });

  const pendingId = callMutation.isPending ? callMutation.variables.id : null;

  const exportCsv = async () => {
    setExporting(true);
    try {
      await downloadIncompleteCsv(filterParams);
    } catch (error) {
      toast.error(parseApiError(error, 'Could not export the list.').message);
    } finally {
      setExporting(false);
    }
  };

  const goToPage = (next) => {
    setPage(next);
    document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="space-y-3">
      <PageHeader
        title="Incomplete Orders"
        subtitle={
          meta
            ? `${formatNumber(meta.total)} lead${meta.total === 1 ? '' : 's'}${hasFilters ? ' match your filters' : ''}. Customers who started checkout but did not finish.`
            : 'Customers who started checkout but did not finish.'
        }
      >
        <Button variant="secondary" size="sm" onClick={() => listQuery.refetch()} disabled={listQuery.isFetching} aria-label="Refresh incomplete orders">
          <RefreshCw className={cn('size-4', listQuery.isFetching && 'animate-spin')} aria-hidden="true" />
        </Button>

        <Button variant="secondary" size="sm" onClick={exportCsv} loading={exporting} disabled={!meta?.total}>
          {!exporting && <Download className="size-4" aria-hidden="true" />}
          Export CSV
        </Button>
      </PageHeader>

      <div className="flex flex-wrap items-center gap-2">
        <SearchInput value={filters.search} onCommit={commitSearch} placeholder="Search name or phone…" />
        <SelectInput
          className="w-48"
          aria-label="Contact status"
          options={CALL_STATUS_FILTER}
          value={filters.callStatus}
          onChange={(event) => patchFilters({ callStatus: event.target.value })}
        />

        {hasFilters && (
          <button type="button" onClick={clearFilters} className="text-xs font-semibold text-slate-500 transition hover:text-slate-800">
            Clear filters
          </button>
        )}
      </div>

      {listQuery.isError && !listQuery.data ? (
        <Alert variant="error">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{parseApiError(listQuery.error, 'Could not load incomplete orders.').message}</span>
            <Button variant="secondary" size="sm" onClick={() => listQuery.refetch()}>
              Try again
            </Button>
          </div>
        </Alert>
      ) : (
        <div className="overflow-hidden rounded-md border border-slate-200 bg-white">
          {!listQuery.isPending && items.length === 0 ? (
            <EmptyState
              icon={PhoneMissed}
              title={hasFilters ? 'No leads match these filters' : 'No incomplete orders'}
              text={hasFilters ? 'Try removing a filter or searching for another name or number.' : 'Leads appear here when a customer enters a phone number at checkout and leaves.'}
            >
              {hasFilters && (
                <Button variant="secondary" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              )}
            </EmptyState>
          ) : (
            <>
              <IncompleteOrdersTable
                orders={items}
                loading={listQuery.isPending}
                dimmed={listQuery.isPlaceholderData}
                canEdit={canEdit}
                isPending={(id) => pendingId === id}
                onCallStatus={(order, status) => callMutation.mutate({ id: order.id, status })}
                onView={(order) => setViewId(order.id)}
                onAbandon={(order) => setConfirm({ kind: 'abandon', order })}
                onDelete={(order) => setConfirm({ kind: 'delete', order })}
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

      {viewing && <IncompleteDetailModal key={viewing.id} order={viewing} onClose={closeView} />}

      <ConfirmDialog
        open={Boolean(confirm)}
        danger={confirm?.kind === 'delete'}
        loading={actionMutation.isPending}
        title={confirm?.kind === 'delete' ? 'Remove this lead?' : 'Mark as abandoned?'}
        message={
          confirm
            ? confirm.kind === 'delete'
              ? `${confirm.order.name} (${confirm.order.phone}) will be permanently removed. If the customer starts checkout again, a new lead is created.`
              : `${confirm.order.name} (${confirm.order.phone}) stays in this list but is tagged as abandoned.`
            : ''
        }
        confirmLabel={confirm?.kind === 'delete' ? 'Remove' : 'Mark abandoned'}
        onClose={closeConfirm}
        onConfirm={() => actionMutation.mutate(confirm)}
      />
    </div>
  );
}