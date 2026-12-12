import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PackageX, Plus } from 'lucide-react';
import {
  STOCK_INCIDENTS_KEY,
  fetchIncidentTypes,
  fetchIncidents,
  rejectIncidentClaim,
} from '@/api/stockIncidents';
import IncidentFormModal from '@/components/stockIncidents/IncidentFormModal';
import { ClaimDialog, ReverseDialog } from '@/components/stockIncidents/IncidentDialogs';
import StockIncidentsTable from '@/components/stockIncidents/StockIncidentsTable';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import DateRangeFilter from '@/components/ui/DateRangeFilter';
import PageHeader from '@/components/ui/PageHeader';
import Pagination from '@/components/ui/Pagination';
import SearchInput from '@/components/ui/SearchInput';
import { EmptyState } from '@/components/ui/TableParts';
import { CLAIM_STATUS, INCIDENT_FILTER_KEYS, INCIDENT_STATUS, inputClass } from '@/config/stockIncidents';
import { useAuth } from '@/hooks/useAuth';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useToast } from '@/hooks/useToast';
import { useUrlFilters } from '@/hooks/useUrlFilters';
import { parseApiError } from '@/lib/errors';
import { formatMoney, formatNumber } from '@/lib/format';

function StatCard({ label, value, hint, accent = false }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
      <p className="text-xs font-bold text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-black ${accent ? 'text-amber-600' : 'text-slate-900'}`}>{value}</p>
      <p className="mt-0.5 text-[11px] text-slate-400">{hint}</p>
    </div>
  );
}

export default function StockIncidentsPage() {
  usePageTitle('Stock Incidents');

  const toast = useToast();
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const { filters, limit, patch, clear, apiParams } = useUrlFilters(INCIDENT_FILTER_KEYS);
  const hasFilters = Object.keys(filters).length > 0;

  const canCreate = can('stock-incidents.create');
  const canClaim = can('stock-incidents.claim');
  const canReverse = can('stock-incidents.reverse');

  // form: { mode, prefillOrder } | null
  const [form, setForm] = useState(null);
  const [claiming, setClaiming] = useState(null); // { incident, action }
  const [reversing, setReversing] = useState(null);
  const [rejecting, setRejecting] = useState(null);

  // Opened from an order page: /stock-incidents?order=<order id>
  const orderParam = searchParams.get('order');
  useEffect(() => {
    if (!orderParam) return;

    if (canCreate) setForm({ mode: 'order', prefillOrder: orderParam });

    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.delete('order');
        return next;
      },
      { replace: true }
    );
  }, [orderParam, canCreate, setSearchParams]);

  const typesQuery = useQuery({
    queryKey: [...STOCK_INCIDENTS_KEY, 'types'],
    queryFn: fetchIncidentTypes,
    staleTime: Infinity,
  });
  const types = typesQuery.data ?? [];

  const listQuery = useQuery({
    queryKey: [...STOCK_INCIDENTS_KEY, 'list', apiParams],
    queryFn: () => fetchIncidents(apiParams),
    placeholderData: keepPreviousData,
  });

  const items = listQuery.data?.items ?? [];
  const meta = listQuery.data?.meta;
  const stats = meta?.stats;

  const rejectMutation = useMutation({
    mutationFn: (incident) => rejectIncidentClaim(incident.id),
    onSuccess: () => {
      toast.success('Claim marked as rejected. The loss stays written off.');
      queryClient.invalidateQueries({ queryKey: STOCK_INCIDENTS_KEY });
      setRejecting(null);
    },
    onError: (error) => {
      toast.error(parseApiError(error, 'Could not reject the claim.').message);
      setRejecting(null);
    },
  });

  const closeForm = useCallback(() => setForm(null), []);
  const closeClaim = useCallback(() => setClaiming(null), []);
  const closeReverse = useCallback(() => setReversing(null), []);
  const commitSearch = useCallback((search) => patch({ search }), [patch]);

  const goToPage = (next) => {
    patch({ page: next > 1 ? next : '' }, { keepPage: true });
    document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Stock Incidents"
        subtitle="Lost or damaged parcels, goods lost or damaged by us, and free samples. Every case keeps its reason and history."
      >
        {canCreate && (
          <>
            <Button variant="secondary" size="sm" onClick={() => setForm({ mode: 'order' })}>
              Courier lost / damaged
            </Button>
            <Button size="sm" onClick={() => setForm({ mode: 'stock' })}>
              <Plus className="size-4" aria-hidden="true" />
              Lost by us · Sample
            </Button>
          </>
        )}
      </PageHeader>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="Units written off" value={stats ? formatNumber(stats.lostUnits) : '—'} hint="Lost + damaged, current filters" />
        <StatCard label="Free samples (units)" value={stats ? formatNumber(stats.sampleUnits) : '—'} hint="Current filters" />
        <StatCard
          label="Courier claims outstanding"
          value={stats ? `৳${formatMoney(stats.claimsOutstanding)}` : '—'}
          hint="Filed, not yet paid"
          accent={Boolean(stats?.claimsOutstanding)}
        />
      </div>

      <Card className="space-y-3 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-500">Search</label>
            <SearchInput value={filters.search ?? ''} onCommit={commitSearch} placeholder="Incident, order, product or recipient" />
          </div>

          <div>
            <label htmlFor="filter-type" className="mb-1 block text-xs font-medium text-slate-500">
              Type
            </label>
            <select id="filter-type" className={inputClass} value={filters.type ?? ''} onChange={(event) => patch({ type: event.target.value })}>
              <option value="">All types</option>
              {types.map((type) => (
                <option key={type.key} value={type.key}>
                  {type.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-claim" className="mb-1 block text-xs font-medium text-slate-500">
              Claim
            </label>
            <select id="filter-claim" className={inputClass} value={filters.claim ?? ''} onChange={(event) => patch({ claim: event.target.value })}>
              <option value="">Any</option>
              {Object.entries(CLAIM_STATUS).map(([value, { label }]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">Date range</label>
            <DateRangeFilter from={filters.from ?? ''} to={filters.to ?? ''} onChange={(from, to) => patch({ from, to })} />
          </div>

          <div>
            <label htmlFor="filter-status" className="mb-1 block text-xs font-medium text-slate-500">
              Status
            </label>
            <select id="filter-status" className={inputClass} value={filters.status ?? ''} onChange={(event) => patch({ status: event.target.value })}>
              <option value="">Posted + reversed</option>
              {Object.entries(INCIDENT_STATUS).map(([value, { label }]) => (
                <option key={value} value={value}>
                  {label} only
                </option>
              ))}
            </select>
          </div>
        </div>

        {hasFilters && (
          <button type="button" onClick={clear} className="text-xs font-medium text-primary-600 hover:text-primary-700">
            Clear filters
          </button>
        )}
      </Card>

      {listQuery.isError && !listQuery.data ? (
        <Alert variant="error">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{parseApiError(listQuery.error, 'Could not load the incidents.').message}</span>
            <Button variant="secondary" size="sm" onClick={() => listQuery.refetch()}>
              Try again
            </Button>
          </div>
        </Alert>
      ) : (
        <Card className="overflow-hidden">
          {!listQuery.isPending && items.length === 0 ? (
            <EmptyState
              icon={PackageX}
              title={hasFilters ? 'No incidents match the selected filters.' : 'No incidents recorded.'}
              text={hasFilters ? undefined : 'Report a lost or damaged parcel, lost or damaged stock, or a free sample.'}
            >
              {hasFilters && (
                <Button variant="secondary" size="sm" onClick={clear}>
                  Clear filters
                </Button>
              )}
            </EmptyState>
          ) : (
            <>
              <StockIncidentsTable
                incidents={items}
                loading={listQuery.isPending}
                dimmed={listQuery.isPlaceholderData}
                canClaim={canClaim}
                canReverse={canReverse}
                onClaim={(incident, action) => setClaiming({ incident, action })}
                onReject={setRejecting}
                onReverse={setReversing}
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

      {form && typesQuery.isSuccess && (
        <IncidentFormModal mode={form.mode} types={types} prefillOrder={form.prefillOrder ?? null} onClose={closeForm} />
      )}

      {claiming && <ClaimDialog incident={claiming.incident} action={claiming.action} onClose={closeClaim} />}

      {reversing && <ReverseDialog incident={reversing} onClose={closeReverse} />}

      <ConfirmDialog
        open={Boolean(rejecting)}
        title="Reject this claim?"
        message="Mark this claim as rejected. The loss stays written off."
        confirmLabel="Mark as rejected"
        loading={rejectMutation.isPending}
        onConfirm={() => rejectMutation.mutate(rejecting)}
        onClose={() => setRejecting(null)}
      />
    </div>
  );
}