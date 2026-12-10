import { useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ban, Check, Download, Phone, RefreshCw, Search, SearchX, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  CALL_STATUSES_KEY,
  INCOMPLETE_KEY,
  abandonLead,
  deleteLead,
  exportIncomplete,
  fetchCallStatuses,
  fetchIncomplete,
  updateCallStatus,
} from '@/api/incomplete';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import Pagination from '@/components/ui/Pagination';
import StatusPill from '@/components/ui/StatusPill';
import { SelectInput } from '@/components/ui/fields';
import { useAuth } from '@/hooks/useAuth';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useToast } from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';
import { formatDateTime, formatMoney, titleCase } from '@/lib/format';
import { cn } from '@/lib/utils';

const LIMIT = 15;
const HEADERS = ['Customer', 'Cart', 'Source', 'Contact status', 'Attempts', 'Last activity', ''];

function CartSummary({ lead }) {
  const [first] = lead.items;
  const name = first ? String(first.name ?? 'Unknown product') : null;

  return (
    <div className="max-w-[14rem]">
      {name ? (
        <p className="truncate text-sm text-slate-800" title={name}>
          {name}
          {lead.items.length > 1 ? <span className="text-slate-500"> · +{lead.items.length - 1} more</span> : null}
        </p>
      ) : (
        <p className="text-sm text-slate-400">Empty cart</p>
      )}
      {lead.total != null && <p className="text-[11px] font-semibold text-slate-600">{formatMoney(lead.total)}</p>}
      {lead.failedReason && <p className="mt-0.5 truncate text-[11px] text-red-600" title={lead.failedReason}>{lead.failedReason}</p>}
    </div>
  );
}

export default function IncompleteOrdersPage() {
  usePageTitle('Incomplete Orders');

  const { can } = useAuth();
  const canEdit = can('orders.edit');
  const queryClient = useQueryClient();
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [callStatus, setCallStatus] = useState('');
  const [page, setPage] = useState(1);
  const [confirm, setConfirm] = useState(null); // { type: 'abandon' | 'delete', lead }
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 400);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [debounced, callStatus]);

  const params = { page, limit: LIMIT, search: debounced || undefined, callStatus: callStatus || undefined };

  const listQuery = useQuery({
    queryKey: [...INCOMPLETE_KEY, 'list', params],
    queryFn: () => fetchIncomplete(params),
    placeholderData: keepPreviousData,
  });

  const statusesQuery = useQuery({ queryKey: CALL_STATUSES_KEY, queryFn: fetchCallStatuses, staleTime: 60 * 60_000 });

  const items = listQuery.data?.items ?? [];
  const meta = listQuery.data?.meta;
  const statuses = statusesQuery.data ?? [];

  const groups = useMemo(() => {
    const map = new Map();
    for (const status of statuses) map.set(status.group, [...(map.get(status.group) ?? []), status]);
    return [...map.entries()];
  }, [statuses]);

  // Abandoning or deleting the last row of the last page: step back one page.
  useEffect(() => {
    if (meta && meta.totalPages >= 1 && page > meta.totalPages) setPage(meta.totalPages);
  }, [meta, page]);

  const refresh = () => queryClient.invalidateQueries({ queryKey: INCOMPLETE_KEY });

  const changeStatus = useMutation({
    mutationFn: ({ id, status }) => updateCallStatus(id, status),
    onSuccess: (lead) => {
      refresh();
      toast.success(`Status updated: ${lead.callStatus.label}`);
    },
    onError: (error) => toast.error(parseApiError(error, 'Could not save the status.').message),
  });

  const abandon = useMutation({
    mutationFn: (id) => abandonLead(id),
    onSuccess: (message) => {
      refresh();
      toast.success(message);
      setConfirm(null);
    },
    onError: (error) => toast.error(parseApiError(error, 'Could not mark it abandoned.').message),
  });

  const remove = useMutation({
    mutationFn: (id) => deleteLead(id),
    onSuccess: (message) => {
      refresh();
      toast.success(message);
      setConfirm(null);
    },
    onError: (error) => toast.error(parseApiError(error, 'Could not remove it.').message),
  });

  const runExport = async () => {
    setExporting(true);
    try {
      await exportIncomplete({ search: params.search, callStatus: params.callStatus });
    } catch (error) {
      toast.error(parseApiError(error, 'Could not export the incomplete orders.').message);
    } finally {
      setExporting(false);
    }
  };

  const busy = abandon.isPending || remove.isPending;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Incomplete Orders</h1>
          <p className="mt-1 text-sm text-slate-500">
            {meta ? `${meta.total} abandoned checkout${meta.total === 1 ? '' : 's'}.` : 'Customers who started checking out but did not finish.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={runExport} loading={exporting}>
            <Download className="size-4" aria-hidden="true" />
            Export CSV
          </Button>
          <Button variant="secondary" size="sm" onClick={refresh} disabled={listQuery.isFetching} aria-label="Refresh incomplete orders">
            <RefreshCw className={cn('size-4', listQuery.isFetching && 'animate-spin')} aria-hidden="true" />
            Refresh
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search name or phone…"
            aria-label="Search incomplete orders"
            className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary-500 focus:outline-none focus:ring-4 focus:ring-primary-500/15"
          />
        </div>

        <SelectInput aria-label="Filter by contact status" className="w-52" value={callStatus} onChange={(event) => setCallStatus(event.target.value)}>
          <option value="">All contact statuses</option>
          {groups.map(([group, list]) => (
            <optgroup key={group} label={group}>
              {list.map((status) => (
                <option key={status.key} value={status.key}>
                  {status.label}
                </option>
              ))}
            </optgroup>
          ))}
        </SelectInput>
      </div>

      {listQuery.isError && !listQuery.data ? (
        <Alert variant="error">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{parseApiError(listQuery.error, 'Could not load the incomplete orders.').message}</span>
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
              <p className="mt-3 text-sm font-semibold text-slate-700">No incomplete orders found.</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className={cn('min-w-full text-left transition-opacity', listQuery.isPlaceholderData && 'opacity-60')}>
                  <thead className="border-b border-slate-100 bg-slate-50/70">
                    <tr>
                      {HEADERS.map((header) => (
                        <th key={header || 'actions'} scope="col" className="whitespace-nowrap px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {listQuery.isPending
                      ? Array.from({ length: 6 }, (_, row) => (
                          <tr key={row}>
                            <td colSpan={HEADERS.length} className="px-4 py-4">
                              <div className="h-4 w-full animate-pulse rounded bg-slate-200/70" />
                            </td>
                          </tr>
                        ))
                      : items.map((lead) => (
                          <tr key={lead.id}>
                            <td className="px-4 py-3.5">
                              <p className="text-sm font-semibold text-slate-800">{lead.name || 'No name'}</p>
                              <p className="text-[11px] text-slate-500">{[lead.phone, lead.city].filter(Boolean).join(' · ')}</p>
                            </td>

                            <td className="px-4 py-3.5">
                              <CartSummary lead={lead} />
                            </td>

                            <td className="px-4 py-3.5">
                              <p className="text-sm text-slate-700">{titleCase(lead.source)}</p>
                              {lead.trafficSource && <p className="text-[11px] text-slate-500">{lead.trafficSourceLabel}</p>}
                            </td>

                            <td className="px-4 py-3.5">
                              {canEdit && statuses.length > 0 ? (
                                <SelectInput
                                  size="sm"
                                  aria-label={`Contact status for ${lead.name || lead.phone}`}
                                  className="w-44"
                                  value={lead.callStatus.key}
                                  disabled={changeStatus.isPending && changeStatus.variables?.id === lead.id}
                                  onChange={(event) => event.target.value !== lead.callStatus.key && changeStatus.mutate({ id: lead.id, status: event.target.value })}
                                >
                                  {groups.map(([group, list]) => (
                                    <optgroup key={group} label={group}>
                                      {list.map((status) => (
                                        <option key={status.key} value={status.key}>
                                          {status.label}
                                        </option>
                                      ))}
                                    </optgroup>
                                  ))}
                                </SelectInput>
                              ) : (
                                <StatusPill label={lead.callStatus.label} color={lead.callStatus.color} />
                              )}
                              {lead.callStatusUpdatedBy && <p className="mt-1 text-[11px] text-slate-400">by {lead.callStatusUpdatedBy}</p>}
                            </td>

                            <td className="px-4 py-3.5 text-sm text-slate-700">{lead.attempts}</td>

                            <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-500">{formatDateTime(lead.lastActivityAt)}</td>

                            <td className="px-4 py-3.5">
                              <div className="flex items-center justify-end gap-1">
                                <a
                                  href={`tel:${lead.phone}`}
                                  aria-label={`Call ${lead.name || lead.phone}`}
                                  className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                                >
                                  <Phone className="size-4" />
                                </a>

                                {canEdit && (
                                  <>
                                    <Link
                                      to={`/orders/new?incomplete=${lead.id}`}
                                      aria-label={`Confirm order for ${lead.name || lead.phone}`}
                                      title="Confirm as an order"
                                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-emerald-50 hover:text-emerald-600"
                                    >
                                      <Check className="size-4" />
                                    </Link>
                                    {lead.status !== 'abandoned' && (
                                      <button
                                        type="button"
                                        onClick={() => setConfirm({ type: 'abandon', lead })}
                                        aria-label="Mark as abandoned"
                                        title="Mark as abandoned"
                                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-amber-50 hover:text-amber-600"
                                      >
                                        <Ban className="size-4" />
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => setConfirm({ type: 'delete', lead })}
                                      aria-label="Delete"
                                      title="Delete"
                                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                                    >
                                      <Trash2 className="size-4" />
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                  </tbody>
                </table>
              </div>

              {meta && <Pagination page={meta.page} totalPages={meta.totalPages} total={meta.total} limit={LIMIT} onPage={setPage} />}
            </>
          )}
        </Card>
      )}

      <ConfirmDialog
        open={confirm?.type === 'abandon'}
        title="Mark as abandoned?"
        message={`${confirm?.lead.name || confirm?.lead.phone || 'This lead'} will be marked abandoned.`}
        confirmLabel="Mark abandoned"
        loading={busy}
        onConfirm={() => abandon.mutate(confirm.lead.id)}
        onClose={() => setConfirm(null)}
      />

      <ConfirmDialog
        open={confirm?.type === 'delete'}
        danger
        title="Delete this incomplete order?"
        message="It is removed permanently. This cannot be undone."
        confirmLabel="Delete"
        loading={busy}
        onConfirm={() => remove.mutate(confirm.lead.id)}
        onClose={() => setConfirm(null)}
      />
    </div>
  );
}