import { useCallback, useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw, SearchX } from 'lucide-react';
import {
  CONVERSION_EVENTS_KEY,
  fetchConversionEvents,
  fetchConversionSummary,
  resendConversionEvents,
  resendFailedConversionEvents,
} from '@/api/conversionEvents';
import ConversionEventModal from '@/components/conversions/ConversionEventModal';
import ConversionEventsTable from '@/components/conversions/ConversionEventsTable';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import DateRangeFilter from '@/components/ui/DateRangeFilter';
import PageHeader from '@/components/ui/PageHeader';
import Pagination from '@/components/ui/Pagination';
import SearchInput from '@/components/ui/SearchInput';
import { EmptyState } from '@/components/ui/TableParts';
import { EVENT_FILTER_KEYS, EVENT_PLATFORMS, isResendable } from '@/config/conversionEvents';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useToast } from '@/hooks/useToast';
import { useUrlFilters } from '@/hooks/useUrlFilters';
import { parseApiError } from '@/lib/errors';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

const POLL_MS = 5000;

const selectClass =
  'h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-primary-500 focus:outline-none focus:ring-4 focus:ring-primary-500/15';

// `status: null` = a plain counter that is not a filter.
const STAT_CARDS = [
  { key: 'total', label: 'Total', status: '', dot: 'bg-slate-700' },
  { key: 'sent', label: 'Sent', status: 'sent', dot: 'bg-green-500' },
  { key: 'pending', label: 'Pending', status: 'pending', dot: 'bg-amber-500' },
  { key: 'failed', label: 'Failed', status: 'failed', dot: 'bg-red-500' },
  { key: 'today', label: 'Today', status: null, dot: 'bg-primary-500' },
];

const resendMessage = ({ requeued, skipped, hasMore }) => {
  const parts = [`Re-queued ${formatNumber(requeued)} event${requeued === 1 ? '' : 's'}.`];
  if (skipped > 0) parts.push(`${formatNumber(skipped)} skipped (already sent or still being delivered).`);
  if (hasMore) parts.push('More failed events remain: run it again.');
  return parts.join(' ');
};

function StatCard({ card, value, active, onClick }) {
  const body = (
    <>
      <span className={cn('size-2.5 shrink-0 rounded-full', card.dot)} aria-hidden="true" />
      <span className="min-w-0">
        <span className="block truncate text-[11px] font-bold uppercase tracking-wide text-slate-500">{card.label}</span>
        <span className="block text-xl font-black text-slate-900">{value}</span>
      </span>
    </>
  );

  const base = 'flex items-center gap-3 rounded-2xl border bg-white p-4 text-left shadow-sm transition';

  if (card.status === null) return <div className={cn(base, 'border-slate-100')}>{body}</div>;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(base, active ? 'border-primary-300 ring-2 ring-primary-100' : 'border-slate-100 hover:border-slate-300')}
    >
      {body}
    </button>
  );
}

export default function ConversionEventsPage() {
  usePageTitle('Tracking Events');

  const toast = useToast();
  const queryClient = useQueryClient();
  const { filters, limit, patch, clear, apiParams } = useUrlFilters(EVENT_FILTER_KEYS);
  const hasFilters = Object.keys(filters).length > 0;

  const [selected, setSelected] = useState(() => new Set());
  const [viewingId, setViewingId] = useState(null);
  const [confirmAll, setConfirmAll] = useState(false);

  // A different page or filter shows different rows: drop the selection.
  useEffect(() => {
    setSelected(new Set());
  }, [apiParams]);

  const listQuery = useQuery({
    queryKey: [...CONVERSION_EVENTS_KEY, 'list', apiParams],
    queryFn: () => fetchConversionEvents(apiParams),
    placeholderData: keepPreviousData,
    // Watch pending events turn into sent / failed.
    refetchInterval: (query) => (query.state.data?.items.some((event) => event.status === 'pending') ? POLL_MS : false),
  });

  const summaryQuery = useQuery({
    queryKey: [...CONVERSION_EVENTS_KEY, 'summary'],
    queryFn: fetchConversionSummary,
    staleTime: 15_000,
    refetchInterval: (query) => (query.state.data?.stats.pending > 0 ? POLL_MS : false),
  });

  const items = listQuery.data?.items ?? [];
  const meta = listQuery.data?.meta;
  const stats = summaryQuery.data?.stats;
  const eventNames = summaryQuery.data?.eventNames ?? [];

  const afterResend = (result) => {
    if (result.requeued > 0) toast.success(resendMessage(result));
    else toast.error(`Nothing was re-queued. ${resendMessage(result)}`);

    setSelected(new Set());
    queryClient.invalidateQueries({ queryKey: CONVERSION_EVENTS_KEY });
  };

  const resendMutation = useMutation({
    mutationFn: resendConversionEvents,
    onSuccess: afterResend,
    onError: (error) => toast.error(parseApiError(error, 'Could not re-queue the events.').message),
  });

  const resendFailedMutation = useMutation({
    mutationFn: resendFailedConversionEvents,
    onSuccess: (result) => {
      setConfirmAll(false);
      afterResend(result);
    },
    onError: (error) => {
      setConfirmAll(false);
      toast.error(parseApiError(error, 'Could not re-queue the failed events.').message);
    },
  });

  const commitSearch = useCallback((search) => patch({ search }), [patch]);
  const closeModal = useCallback(() => setViewingId(null), []);

  const toggleRow = (id) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const toggleAll = () => {
    const ids = items.filter(isResendable).map((event) => event.id);
    const allSelected = ids.length > 0 && ids.every((id) => selected.has(id));

    setSelected((current) => {
      const next = new Set(current);
      ids.forEach((id) => (allSelected ? next.delete(id) : next.add(id)));
      return next;
    });
  };

  const goToPage = (next) => {
    patch({ page: next > 1 ? next : '' }, { keepPage: true });
    document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const refresh = () => {
    listQuery.refetch();
    summaryQuery.refetch();
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Tracking Events" subtitle="Server-side Facebook and TikTok conversion events. Monitor delivery and re-queue failures.">
        <Button variant="secondary" size="sm" onClick={refresh} disabled={listQuery.isFetching} aria-label="Refresh events">
          <RefreshCw className={cn('size-4', listQuery.isFetching && 'animate-spin')} aria-hidden="true" />
          Refresh
        </Button>
        {stats?.failed > 0 && (
          <Button variant="danger" size="sm" onClick={() => setConfirmAll(true)}>
            Re-queue all failed ({formatNumber(stats.failed)})
          </Button>
        )}
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {STAT_CARDS.map((card) => (
          <StatCard
            key={card.key}
            card={card}
            value={stats ? formatNumber(stats[card.key]) : '—'}
            active={card.status !== null && (filters.status ?? '') === card.status}
            onClick={() => patch({ status: filters.status === card.status ? '' : card.status })}
          />
        ))}
      </div>

      <Card className="space-y-3 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-500">Search</label>
            <SearchInput
              value={filters.search ?? ''}
              onCommit={commitSearch}
              placeholder="Event ID, order #, customer name, phone or email"
            />
          </div>

          <div>
            <label htmlFor="event-platform" className="mb-1 block text-xs font-medium text-slate-500">
              Platform
            </label>
            <select
              id="event-platform"
              className={selectClass}
              value={filters.platform ?? ''}
              onChange={(event) => patch({ platform: event.target.value })}
            >
              <option value="">All Platforms</option>
              {Object.entries(EVENT_PLATFORMS).map(([value, { label }]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="event-name" className="mb-1 block text-xs font-medium text-slate-500">
              Event type
            </label>
            <select
              id="event-name"
              className={selectClass}
              value={filters.eventName ?? ''}
              onChange={(event) => patch({ eventName: event.target.value })}
            >
              <option value="">All Event Types</option>
              {eventNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Date range</label>
          <DateRangeFilter from={filters.from ?? ''} to={filters.to ?? ''} onChange={(from, to) => patch({ from, to })} />
        </div>

        {hasFilters && (
          <button type="button" onClick={clear} className="text-xs font-medium text-primary-600 hover:text-primary-700">
            Clear filters
          </button>
        )}
      </Card>

      {selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-primary-200 bg-primary-50 px-4 py-3">
          <span className="text-sm font-bold text-primary-700">{formatNumber(selected.size)} selected</span>
          <Button size="sm" loading={resendMutation.isPending} onClick={() => resendMutation.mutate([...selected])}>
            Re-queue selected
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setSelected(new Set())}>
            Clear
          </Button>
        </div>
      )}

      {listQuery.isError && !listQuery.data ? (
        <Alert variant="error">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{parseApiError(listQuery.error, 'Could not load the tracking events.').message}</span>
            <Button variant="secondary" size="sm" onClick={() => listQuery.refetch()}>
              Try again
            </Button>
          </div>
        </Alert>
      ) : (
        <Card className="overflow-hidden">
          {!listQuery.isPending && items.length === 0 ? (
            <EmptyState
              icon={SearchX}
              title={hasFilters ? 'No events match the selected filters.' : 'No tracking events yet.'}
              text={hasFilters ? undefined : 'Events appear here once purchases are confirmed and Facebook or TikTok is set up in Settings.'}
            >
              {hasFilters && (
                <Button variant="secondary" size="sm" onClick={clear}>
                  Clear filters
                </Button>
              )}
            </EmptyState>
          ) : (
            <>
              <ConversionEventsTable
                events={items}
                loading={listQuery.isPending}
                dimmed={listQuery.isPlaceholderData}
                selected={selected}
                onToggle={toggleRow}
                onToggleAll={toggleAll}
                onView={(event) => setViewingId(event.id)}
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

      <ConversionEventModal
        eventId={viewingId}
        onClose={closeModal}
        onResend={(ids) => resendMutation.mutate(ids)}
        resending={resendMutation.isPending}
      />

      <ConfirmDialog
        open={confirmAll}
        title="Re-queue all failed events?"
        message="Every failed event, newest first (up to 1,000 at a time), is sent again. Meta only accepts events up to 7 days old, so older ones will fail again."
        confirmLabel="Re-queue"
        loading={resendFailedMutation.isPending}
        onConfirm={() => resendFailedMutation.mutate()}
        onClose={() => setConfirmAll(false)}
      />
    </div>
  );
}