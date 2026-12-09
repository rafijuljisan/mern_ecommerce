import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { RefreshCw, Search, SearchX, X } from 'lucide-react';
import { ACTIVITY_KEY, fetchActivity, fetchActivityFilters } from '@/api/activity';
import ActivityTable from '@/components/activity/ActivityTable';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import DateRangeFilter from '@/components/ui/DateRangeFilter';
import Pagination from '@/components/ui/Pagination';
import { useActivityFilters } from '@/hooks/useActivityFilters';
import { usePageTitle } from '@/hooks/usePageTitle';
import { parseApiError } from '@/lib/errors';
import { cn } from '@/lib/utils';

const selectClass =
  'h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-primary-500 focus:outline-none focus:ring-4 focus:ring-primary-500/15';

const moduleLabel = (name) => {
  const text = String(name).replace(/_/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
};

/** Search box that updates the URL 400 ms after the person stops typing. */
function SearchBox({ value, onCommit }) {
  const [text, setText] = useState(value);

  // The URL changed from somewhere else (clear filters, a link): follow it.
  useEffect(() => {
    setText(value);
  }, [value]);

  useEffect(() => {
    if (text.trim() === value) return undefined;

    const timer = setTimeout(() => onCommit(text.trim()), 400);
    return () => clearTimeout(timer);
  }, [text, value, onCommit]);

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
      <input
        type="search"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Search description, module, record, user…"
        aria-label="Search activity"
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

export default function ActivityLogPage() {
  usePageTitle('Activity Log');

  const { filters, limit, patch, clear, apiParams } = useActivityFilters();
  const hasFilters = Object.keys(filters).length > 0;

  const listQuery = useQuery({
    queryKey: [...ACTIVITY_KEY, 'list', apiParams],
    queryFn: () => fetchActivity(apiParams),
    placeholderData: keepPreviousData,
  });

  const optionsQuery = useQuery({
    queryKey: [...ACTIVITY_KEY, 'filters'],
    queryFn: fetchActivityFilters,
    staleTime: 60_000,
  });

  const items = listQuery.data?.items ?? [];
  const meta = listQuery.data?.meta;
  const logNames = optionsQuery.data?.logNames ?? [];
  const causers = optionsQuery.data?.causers ?? [];

  const goToPage = (next) => {
    patch({ page: next > 1 ? next : '' }, { keepPage: true });
    document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const refresh = () => {
    listQuery.refetch();
    optionsQuery.refetch();
  };

  const financeOnly = filters.logName === 'finance';

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Activity Log</h1>
          <p className="mt-1 text-sm text-slate-500">Track admin and system actions across the store.</p>
        </div>

        <Button variant="secondary" size="sm" onClick={refresh} disabled={listQuery.isFetching} aria-label="Refresh activity log">
          <RefreshCw className={cn('size-4', listQuery.isFetching && 'animate-spin')} aria-hidden="true" />
          Refresh
        </Button>
      </div>

      <Card className="space-y-3 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-500">Search</label>
            <SearchBox value={filters.search ?? ''} onCommit={(search) => patch({ search })} />
          </div>

          <div>
            <label htmlFor="activity-user" className="mb-1 block text-xs font-medium text-slate-500">
              User
            </label>
            <select
              id="activity-user"
              className={selectClass}
              value={filters.causer ?? ''}
              onChange={(event) => patch({ causer: event.target.value })}
            >
              <option value="">All Users</option>
              {causers.map((causer) => (
                <option key={causer.id} value={causer.id}>
                  {causer.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="activity-module" className="mb-1 block text-xs font-medium text-slate-500">
              Module
            </label>
            <select
              id="activity-module"
              className={selectClass}
              value={filters.logName ?? ''}
              onChange={(event) => patch({ logName: event.target.value })}
            >
              <option value="">All Modules</option>
              {logNames.map((name) => (
                <option key={name} value={name}>
                  {moduleLabel(name)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Date range</label>
          <DateRangeFilter from={filters.from ?? ''} to={filters.to ?? ''} onChange={(from, to) => patch({ from, to })} />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => patch({ logName: financeOnly ? '' : 'finance' })}
            aria-pressed={financeOnly}
            className={cn(
              'rounded-xl px-3 py-1.5 text-xs font-bold transition',
              financeOnly ? 'bg-primary-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            )}
          >
            Finance only
          </button>

          {hasFilters && (
            <button type="button" onClick={clear} className="text-xs font-medium text-primary-600 hover:text-primary-700">
              Clear filters
            </button>
          )}
        </div>
      </Card>

      {listQuery.isError && !listQuery.data ? (
        <Alert variant="error">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{parseApiError(listQuery.error, 'Could not load the activity log.').message}</span>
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
              <p className="mt-3 text-sm font-semibold text-slate-700">No activity found for the selected filters.</p>
              {hasFilters && (
                <Button variant="secondary" size="sm" className="mt-4" onClick={clear}>
                  Clear filters
                </Button>
              )}
            </div>
          ) : (
            <>
              <ActivityTable activities={items} loading={listQuery.isPending} dimmed={listQuery.isPlaceholderData} />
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