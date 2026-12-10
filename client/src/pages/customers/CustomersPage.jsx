import { useCallback, useEffect, useMemo } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { RefreshCw, ShoppingBag, UserPlus, UserRound, Users } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { CUSTOMERS_KEY, CUSTOMER_STATS_KEY, fetchCustomerStats, fetchCustomers } from '@/api/customers';
import CustomersTable from '@/components/customers/CustomersTable';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import PageHeader from '@/components/ui/PageHeader';
import Pagination from '@/components/ui/Pagination';
import SearchInput from '@/components/ui/SearchInput';
import { EmptyState } from '@/components/ui/TableParts';
import { SelectInput } from '@/components/ui/fields';
import { CUSTOMER_SORTS, CUSTOMER_TYPES } from '@/config/customers';
import { PAGE_SIZES } from '@/config/orders';
import { usePageTitle } from '@/hooks/usePageTitle';
import { parseApiError } from '@/lib/errors';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

const EMPTY = [];
const DEFAULTS = { search: '', type: 'all', sort: 'newest', page: 1, limit: PAGE_SIZES[0] };
const TYPE_VALUES = CUSTOMER_TYPES.map((option) => option.value);
const SORT_VALUES = CUSTOMER_SORTS.map((option) => option.value);

function StatCard({ label, value, icon: Icon, tone, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex items-center gap-3 rounded-md border bg-white p-3 text-left transition hover:border-primary-300',
        active ? 'border-primary-400 ring-1 ring-primary-400' : 'border-slate-200'
      )}
    >
      <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-md', tone)}>
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">{label}</span>
        <span className="block text-xl font-bold tabular-nums text-slate-900">{value ?? '—'}</span>
      </span>
    </button>
  );
}

export default function CustomersPage() {
  usePageTitle('Customers');

  // Filters live in the URL, so "Back" from a customer profile keeps the list as it was.
  const [params, setParams] = useSearchParams();
  const search = params.get('search') ?? DEFAULTS.search;
  const type = TYPE_VALUES.includes(params.get('type')) ? params.get('type') : DEFAULTS.type;
  const sort = SORT_VALUES.includes(params.get('sort')) ? params.get('sort') : DEFAULTS.sort;
  const page = Math.max(1, Number(params.get('page')) || 1);
  const limitParam = Number(params.get('limit'));
  const limit = PAGE_SIZES.includes(limitParam) ? limitParam : DEFAULTS.limit;

  const update = useCallback(
    (changes) => {
      setParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          for (const [key, value] of Object.entries(changes)) {
            if (value === '' || value == null || value === DEFAULTS[key]) next.delete(key);
            else next.set(key, String(value));
          }
          return next;
        },
        { replace: true }
      );
    },
    [setParams]
  );

  const query = useMemo(
    () => ({ page, limit, search: search || undefined, type, sort }),
    [page, limit, search, type, sort]
  );

  const listQuery = useQuery({
    queryKey: [...CUSTOMERS_KEY, 'list', query],
    queryFn: () => fetchCustomers(query),
    placeholderData: keepPreviousData,
  });

  const statsQuery = useQuery({ queryKey: CUSTOMER_STATS_KEY, queryFn: fetchCustomerStats, staleTime: 60_000 });

  const items = listQuery.data?.items ?? EMPTY;
  const meta = listQuery.data?.meta;
  const stats = statsQuery.data;
  const hasFilters = Boolean(search) || type !== 'all';

  useEffect(() => {
    if (meta && page > meta.totalPages) update({ page: meta.totalPages });
  }, [meta, page, update]);

  const commitSearch = useCallback((value) => update({ search: value, page: 1 }), [update]);

  const refresh = () => {
    listQuery.refetch();
    statsQuery.refetch();
  };

  const statValue = (key) => (stats ? formatNumber(stats[key]) : null);

  return (
    <div className="space-y-3">
      <PageHeader
        title="Customers"
        subtitle={meta ? `${formatNumber(meta.total)} customer${meta.total === 1 ? '' : 's'}${hasFilters ? ' match your filters' : ''}.` : 'Everyone who has an account or ordered as a guest.'}
      >
        <Button variant="secondary" size="sm" onClick={refresh} disabled={listQuery.isFetching} aria-label="Refresh customers">
          <RefreshCw className={cn('size-4', listQuery.isFetching && 'animate-spin')} aria-hidden="true" />
        </Button>
      </PageHeader>

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <StatCard label="Total customers" value={statValue('total')} icon={Users} tone="bg-slate-100 text-slate-700" active={type === 'all' && !search} onClick={() => update({ type: 'all', search: '', page: 1 })} />
        <StatCard label="New today" value={statValue('newToday')} icon={UserPlus} tone="bg-emerald-50 text-emerald-700" onClick={() => update({ sort: 'newest', page: 1 })} />
        <StatCard label="Have orders" value={statValue('withOrders')} icon={ShoppingBag} tone="bg-primary-50 text-primary-700" onClick={() => update({ type: 'registered', page: 1 })} />
        <StatCard label="Guests" value={statValue('guests')} icon={UserRound} tone="bg-amber-50 text-amber-700" active={type === 'guest'} onClick={() => update({ type: 'guest', page: 1 })} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <SearchInput value={search} onCommit={commitSearch} placeholder="Search by name, email or phone…" />
        <SelectInput aria-label="Customer type" options={CUSTOMER_TYPES} value={type} onChange={(event) => update({ type: event.target.value, page: 1 })} className="w-auto" />
        <SelectInput aria-label="Sort customers" options={CUSTOMER_SORTS} value={sort} onChange={(event) => update({ sort: event.target.value, page: 1 })} className="w-auto" />
      </div>

      {listQuery.isError && !listQuery.data ? (
        <Alert variant="error">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{parseApiError(listQuery.error, 'Could not load customers.').message}</span>
            <Button variant="secondary" size="sm" onClick={() => listQuery.refetch()}>
              Try again
            </Button>
          </div>
        </Alert>
      ) : (
        <div className="overflow-hidden rounded-md border border-slate-200 bg-white">
          {!listQuery.isPending && items.length === 0 ? (
            <EmptyState
              icon={Users}
              title={hasFilters ? 'No customers match these filters' : 'No customers yet'}
              text={hasFilters ? 'Try another search or customer type.' : 'Customers appear here after they register or place an order.'}
            >
              {hasFilters && (
                <Button variant="secondary" size="sm" onClick={() => update({ search: '', type: 'all', page: 1 })}>
                  Clear filters
                </Button>
              )}
            </EmptyState>
          ) : (
            <>
              <CustomersTable customers={items} loading={listQuery.isPending} dimmed={listQuery.isPlaceholderData} />
              {meta && (
                <Pagination
                  page={meta.page}
                  totalPages={meta.totalPages}
                  total={meta.total}
                  limit={limit}
                  onPage={(next) => {
                    update({ page: next });
                    document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  onLimit={(next) => update({ limit: next, page: 1 })}
                />
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}