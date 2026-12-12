import { useCallback, useEffect, useMemo } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { CheckCircle2, Lock, RefreshCw, ShieldAlert, ShieldX, XCircle } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { LOGIN_ATTEMPTS_KEY, fetchLoginAttemptSummary, fetchLoginAttempts } from '@/api/loginAttempts';
import LoginAttemptsTable from '@/components/security/LoginAttemptsTable';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import DateRangeFilter from '@/components/ui/DateRangeFilter';
import PageHeader from '@/components/ui/PageHeader';
import Pagination from '@/components/ui/Pagination';
import SearchInput from '@/components/ui/SearchInput';
import { EmptyState } from '@/components/ui/TableParts';
import { SelectInput } from '@/components/ui/fields';
import { PAGE_SIZES } from '@/config/orders';
import { formatDhakaDateTime } from '@/config/staff';
import { usePageTitle } from '@/hooks/usePageTitle';
import { parseApiError } from '@/lib/errors';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

const EMPTY = [];
const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'success', label: 'Success' },
  { value: 'failed', label: 'Failed' },
  { value: 'locked', label: 'Locked' },
];
const CHANNEL_OPTIONS = [
  { value: '', label: 'Web & mobile app' },
  { value: 'web', label: 'Web only' },
  { value: 'mobile', label: 'Mobile app only' },
];
const FILTER_KEYS = ['search', 'status', 'channel', 'from', 'to'];

function SummaryCard({ label, value, icon: Icon, tone, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'flex items-center gap-3 rounded-md border bg-white p-3 text-left transition hover:border-primary-300',
        active ? 'border-primary-400 ring-1 ring-primary-400' : 'border-slate-200'
      )}
    >
      <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-md', tone)}>
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <span>
        <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">{label}</span>
        <span className="block text-xl font-bold tabular-nums text-slate-900">{value ?? '—'}</span>
        <span className="block text-[11px] text-slate-400">last 24 hours</span>
      </span>
    </button>
  );
}

export default function LoginAttemptsPage() {
  usePageTitle('Login Attempts');

  // Filters live in the URL, like the Laravel page's #[Url] properties.
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => Object.fromEntries(FILTER_KEYS.map((key) => [key, params.get(key) ?? ''])), [params]);
  const page = Math.max(1, Number(params.get('page')) || 1);
  const limitParam = Number(params.get('limit'));
  const limit = PAGE_SIZES.includes(limitParam) ? limitParam : PAGE_SIZES[0];
  const hasFilters = FILTER_KEYS.some((key) => filters[key]);

  const patch = useCallback(
    (changes, { keepPage = false } = {}) => {
      setParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          for (const [key, value] of Object.entries(changes)) {
            if (value === '' || value == null) next.delete(key);
            else next.set(key, String(value));
          }
          if (!keepPage) next.delete('page');
          return next;
        },
        { replace: true }
      );
    },
    [setParams]
  );

  const apiParams = useMemo(
    () => ({ ...Object.fromEntries(FILTER_KEYS.filter((key) => filters[key]).map((key) => [key, filters[key]])), page, limit }),
    [filters, page, limit]
  );

  const listQuery = useQuery({
    queryKey: [...LOGIN_ATTEMPTS_KEY, 'list', apiParams],
    queryFn: () => fetchLoginAttempts(apiParams),
    placeholderData: keepPreviousData,
  });
  const summaryQuery = useQuery({
    queryKey: [...LOGIN_ATTEMPTS_KEY, 'summary'],
    queryFn: fetchLoginAttemptSummary,
    staleTime: 30_000,
  });

  const items = listQuery.data?.items ?? EMPTY;
  const meta = listQuery.data?.meta;
  const summary = summaryQuery.data;
  const suspicious = summary?.suspiciousIps ?? EMPTY;

  useEffect(() => {
    if (meta && page > meta.totalPages) patch({ page: meta.totalPages }, { keepPage: true });
  }, [meta, page, patch]);

  const commitSearch = useCallback((search) => patch({ search }), [patch]);
  const clear = () => patch(Object.fromEntries(FILTER_KEYS.map((key) => [key, ''])));
  const toggleStatus = (status) => patch({ status: filters.status === status ? '' : status });
  const count = (key) => (summary ? formatNumber(summary.last24h[key]) : null);

  return (
    <div className="space-y-3">
      <PageHeader
        title="Login Attempts"
        subtitle={
          meta
            ? `${formatNumber(meta.total)} attempt${meta.total === 1 ? '' : 's'}${hasFilters ? ' match your filters' : ''}. Kept for 180 days.`
            : 'Monitor successful and failed login attempts across the store.'
        }
      >
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            listQuery.refetch();
            summaryQuery.refetch();
          }}
          disabled={listQuery.isFetching}
          aria-label="Refresh login attempts"
        >
          <RefreshCw className={cn('size-4', listQuery.isFetching && 'animate-spin')} aria-hidden="true" />
        </Button>
      </PageHeader>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <SummaryCard label="Successful" value={count('success')} icon={CheckCircle2} tone="bg-emerald-50 text-emerald-700" active={filters.status === 'success'} onClick={() => toggleStatus('success')} />
        <SummaryCard label="Failed" value={count('failed')} icon={XCircle} tone="bg-red-50 text-red-700" active={filters.status === 'failed'} onClick={() => toggleStatus('failed')} />
        <SummaryCard label="Locked out" value={count('locked')} icon={Lock} tone="bg-amber-50 text-amber-700" active={filters.status === 'locked'} onClick={() => toggleStatus('locked')} />
      </div>

      {suspicious.length > 0 && (
        <Alert variant="error">
          <p className="flex items-center gap-1.5 font-semibold">
            <ShieldAlert className="size-4" aria-hidden="true" />
            Repeated failures from {suspicious.length} IP address{suspicious.length === 1 ? '' : 'es'} in the last 24 hours
          </p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {suspicious.map((item) => (
              <li key={item.ip}>
                <button
                  type="button"
                  onClick={() => patch({ search: item.ip, status: '' })}
                  title={`Last attempt ${formatDhakaDateTime(item.lastAt)}`}
                  className="rounded-md border border-red-200 bg-white px-2 py-1 text-xs text-red-800 transition hover:bg-red-100"
                >
                  <span className="font-mono font-semibold">{item.ip}</span> · {item.attempts} failed · {item.accounts} account{item.accounts === 1 ? '' : 's'}
                </button>
              </li>
            ))}
          </ul>
        </Alert>
      )}

      <div className="space-y-3 rounded-md border border-slate-200 bg-white p-3">
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput value={filters.search} onCommit={commitSearch} placeholder="Search email or IP…" />
          <SelectInput aria-label="Status" options={STATUS_OPTIONS} value={filters.status} onChange={(event) => patch({ status: event.target.value })} className="w-auto" />
          <SelectInput aria-label="Channel" options={CHANNEL_OPTIONS} value={filters.channel} onChange={(event) => patch({ channel: event.target.value })} className="w-auto" />
          {hasFilters && (
            <button type="button" onClick={clear} className="text-xs font-medium text-primary-600 hover:text-primary-700">
              Clear filters
            </button>
          )}
        </div>
        <DateRangeFilter from={filters.from} to={filters.to} onChange={(from, to) => patch({ from, to })} />
      </div>

      {listQuery.isError && !listQuery.data ? (
        <Alert variant="error">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{parseApiError(listQuery.error, 'Could not load login attempts.').message}</span>
            <Button variant="secondary" size="sm" onClick={() => listQuery.refetch()}>
              Try again
            </Button>
          </div>
        </Alert>
      ) : (
        <div className="overflow-hidden rounded-md border border-slate-200 bg-white">
          {!listQuery.isPending && items.length === 0 ? (
            <EmptyState icon={ShieldX} title="No login attempts found" text={hasFilters ? 'Nothing matches the selected filters.' : 'Attempts appear here as people sign in.'}>
              {hasFilters && (
                <Button variant="secondary" size="sm" onClick={clear}>
                  Clear filters
                </Button>
              )}
            </EmptyState>
          ) : (
            <>
              <LoginAttemptsTable attempts={items} loading={listQuery.isPending} dimmed={listQuery.isPlaceholderData} />
              {meta && (
                <Pagination
                  page={meta.page}
                  totalPages={meta.totalPages}
                  total={meta.total}
                  limit={limit}
                  onPage={(next) => {
                    patch({ page: next > 1 ? next : '' }, { keepPage: true });
                    document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  onLimit={(next) => patch({ limit: next === PAGE_SIZES[0] ? '' : next })}
                />
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}