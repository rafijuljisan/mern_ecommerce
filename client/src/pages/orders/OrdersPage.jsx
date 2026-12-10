import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { RefreshCw, Search, SearchX, SlidersHorizontal, X } from 'lucide-react';
import { ORDER_LIST_KEY, ORDER_STATS_KEY, fetchOrderStats, fetchOrders } from '@/api/orders';
import OrderStatusTabs from '@/components/orders/OrderStatusTabs';
import BulkActionBar from '@/components/orders/BulkActionBar';
import CreateOrderButton from '@/components/orders/CreateOrderButton';
import ExportButton from '@/components/orders/ExportButton';
import PickupButton from '@/components/orders/PickupButton';
import OrdersFilters, { FilterChips } from '@/components/orders/OrdersFilters';
import OrdersTable from '@/components/orders/OrdersTable';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import Pagination from '@/components/ui/Pagination';
import { useOrderFilters } from '@/hooks/useOrderFilters';
import { usePageTitle } from '@/hooks/usePageTitle';
import { parseApiError } from '@/lib/errors';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

const PANEL_KEYS = ['method', 'courier', 'channel', 'orderLimit', 'dateStart', 'dateEnd', 'confirmedBy', 'confirmedFrom', 'confirmedTo'];

/** Search box that updates the URL 400 ms after the person stops typing. */
function SearchBox({ value, onCommit }) {
  const [text, setText] = useState(value);

  // The URL changed from somewhere else (clear all, a chip, a link): follow it.
  useEffect(() => {
    setText(value);
  }, [value]);

  useEffect(() => {
    if (text.trim() === value) return undefined;

    const timer = setTimeout(() => onCommit(text.trim()), 400);
    return () => clearTimeout(timer);
  }, [text, value, onCommit]);

  return (
    <div className="relative min-w-0 flex-1 sm:max-w-md">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
      <input
        type="search"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Search order no., name, phone or email…"
        aria-label="Search orders"
        className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary-500 focus:outline-none focus:ring-4 focus:ring-primary-500/15 [&::-webkit-search-cancel-button]:hidden"
      />
      {text && (
        <button
          type="button"
          onClick={() => setText('')}
          aria-label="Clear search"
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 transition hover:text-slate-700"
        >
          <X className="size-4" />
        </button>
      )}
    </div>
  );
}

export default function OrdersPage() {
  usePageTitle('Orders');

  const { filters, page, limit, sortKey, order, patch, clear, apiParams } = useOrderFilters();
  const panelCount = PANEL_KEYS.filter((key) => filters[key]).length;
  const [panelOpen, setPanelOpen] = useState(() => panelCount > 0);
  const [selected, setSelected] = useState(() => new Set());

  useEffect(() => {
    setSelected(new Set());
  }, [apiParams]);

  const listQuery = useQuery({
    queryKey: [...ORDER_LIST_KEY, apiParams],
    queryFn: () => fetchOrders(apiParams),
    placeholderData: keepPreviousData,
  });

  const statsQuery = useQuery({
    queryKey: ORDER_STATS_KEY,
    queryFn: fetchOrderStats,
    refetchInterval: 60_000,
  });

  const items = listQuery.data?.items ?? [];
  const meta = listQuery.data?.meta;
  const activeTab = filters.flagged ? 'flagged' : filters.status || 'all';
  const hasFilters = Object.keys(filters).some((key) => key !== 'status' && key !== 'flagged') || Boolean(filters.status) || Boolean(filters.flagged);
  const refreshing = listQuery.isFetching || statsQuery.isFetching;

  const toggleOne = (id) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleAll = () => setSelected((current) => (current.size === items.length ? new Set() : new Set(items.map((order) => order.id))));
  const clearSelection = () => setSelected(new Set());

  const selectTab = (key) => patch({ status: key === 'all' || key === 'flagged' ? '' : key, flagged: key === 'flagged' });

  const goToPage = (next) => {
    patch({ page: next > 1 ? next : '' }, { keepPage: true });
    document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const refresh = () => {
    listQuery.refetch();
    statsQuery.refetch();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Orders</h1>
          <p className="mt-1 text-sm text-slate-500">
            {statsQuery.data ? `${formatNumber(statsQuery.data.total)} orders in total.` : 'Review, confirm and track every order.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CreateOrderButton />
          <PickupButton />
          <ExportButton params={apiParams} />
          <Button variant="secondary" size="sm" onClick={refresh} disabled={refreshing} aria-label="Refresh orders">
            <RefreshCw className={cn('size-4', refreshing && 'animate-spin')} aria-hidden="true" />
            Refresh
          </Button>
        </div>
      </div>

      <OrderStatusTabs stats={statsQuery.data} active={activeTab} onSelect={selectTab} />

      <div className="flex flex-wrap items-center gap-2">
        <SearchBox value={filters.search ?? ''} onCommit={(search) => patch({ search })} />

        <button
          type="button"
          onClick={() => setPanelOpen((open) => !open)}
          aria-expanded={panelOpen}
          className={cn(
            'inline-flex h-10 items-center gap-2 rounded-lg border px-3.5 text-sm font-semibold transition',
            panelOpen || panelCount > 0
              ? 'border-primary-300 bg-primary-50 text-primary-700'
              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
          )}
        >
          <SlidersHorizontal className="size-4" aria-hidden="true" />
          Filters
          {panelCount > 0 && (
            <span className="flex size-5 items-center justify-center rounded-full bg-primary-600 text-[11px] font-bold text-white">{panelCount}</span>
          )}
        </button>
      </div>

      {panelOpen && <OrdersFilters filters={filters} sortKey={sortKey} order={order} onChange={patch} />}

      <FilterChips filters={filters} onChange={patch} onClear={clear} />

      <BulkActionBar ids={[...selected]} onClear={clearSelection} />

      {listQuery.isError && !listQuery.data ? (
        <Alert variant="error">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{parseApiError(listQuery.error, 'Could not load orders.').message}</span>
            <Button variant="secondary" size="sm" onClick={() => listQuery.refetch()}>
              Try again
            </Button>
          </div>
        </Alert>
      ) : (
        <Card className="overflow-hidden">
          {!listQuery.isPending && items.length === 0 ? (
            <div className="flex flex-col items-center px-6 py-16 text-center">
              <SearchX className="size-9 text-slate-300" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold text-slate-700">{hasFilters ? 'No orders match these filters' : 'No orders yet'}</p>
              <p className="mt-1 text-xs text-slate-500">
                {hasFilters ? 'Try removing a filter or searching for something else.' : 'New orders will appear here as soon as they come in.'}
              </p>
              {hasFilters && (
                <Button variant="secondary" size="sm" className="mt-4" onClick={clear}>
                  Clear filters
                </Button>
              )}
            </div>
          ) : (
            <>
              <OrdersTable
                orders={items}
                loading={listQuery.isPending}
                dimmed={listQuery.isPlaceholderData}
                selected={selected}
                onToggle={toggleOne}
                onToggleAll={toggleAll}
              />
              {meta && (
                <Pagination
                  page={meta.page}
                  totalPages={meta.totalPages}
                  total={meta.total}
                  limit={limit}
                  onPage={goToPage}
                  onLimit={(next) => patch({ limit: next === 20 ? '' : next })}
                />
              )}
            </>
          )}
        </Card>
      )}
    </div>
  );
}