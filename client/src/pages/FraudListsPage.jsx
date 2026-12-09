import { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, SearchX, Trash2 } from 'lucide-react';
import { FRAUD_LISTS_KEY, deleteFraudEntry, fetchFraudLists, saveFraudEntry } from '@/api/fraud';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import Pagination from '@/components/ui/Pagination';
import { Field, SelectInput, TextInput } from '@/components/ui/fields';
import { useAuth } from '@/hooks/useAuth';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useToast } from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

const LIMIT = 20;

const LIST_OPTIONS = [
  { value: 'blacklist', label: 'Blacklist' },
  { value: 'whitelist', label: 'Whitelist' },
];

export default function FraudListsPage() {
  usePageTitle('Fraud Lists');

  const { can } = useAuth();
  const canEdit = can('settings.edit');
  const queryClient = useQueryClient();
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [listType, setListType] = useState('');
  const [page, setPage] = useState(1);

  const [form, setForm] = useState({ type: 'phone', value: '', listType: 'blacklist', reason: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [toDelete, setToDelete] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search.trim()), 400);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [debounced, listType]);

  const params = { page, limit: LIMIT, search: debounced || undefined, listType: listType || undefined };
  const query = useQuery({
    queryKey: [...FRAUD_LISTS_KEY, params],
    queryFn: () => fetchFraudLists(params),
    placeholderData: keepPreviousData,
  });

  const items = query.data?.items ?? [];
  const meta = query.data?.meta;

  // Deleting the last row of the last page: step back one page.
  useEffect(() => {
    if (meta && meta.totalPages >= 1 && page > meta.totalPages) setPage(meta.totalPages);
  }, [meta, page]);

  const add = useMutation({
    mutationFn: () =>
      saveFraudEntry({ type: form.type, value: form.value.trim(), listType: form.listType, reason: form.reason.trim() || undefined }),
    onSuccess: (message) => {
      queryClient.invalidateQueries({ queryKey: FRAUD_LISTS_KEY });
      setForm((current) => ({ ...current, value: '', reason: '' }));
      toast.success(message);
    },
    onError: (error) => {
      const parsed = parseApiError(error, 'Could not save the entry.');
      setErrors(parsed.fieldErrors);
      setFormError(Object.keys(parsed.fieldErrors).length === 0 ? parsed.message : '');
    },
  });

  const remove = useMutation({
    mutationFn: (id) => deleteFraudEntry(id),
    onSuccess: (message) => {
      queryClient.invalidateQueries({ queryKey: FRAUD_LISTS_KEY });
      toast.success(message);
      setToDelete(null);
    },
    onError: (error) => toast.error(parseApiError(error, 'Could not remove the entry.').message),
  });

  const set = (key) => (event) => {
    setForm((current) => ({ ...current, [key]: event.target.value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const submit = (event) => {
    event.preventDefault();
    setFormError('');

    if (!form.value.trim()) return setErrors({ value: 'Enter a value' });

    setErrors({});
    return add.mutate();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Fraud Lists</h1>
        <p className="mt-1 text-sm text-slate-500">Blacklisted phones and addresses flag new orders automatically. Whitelisted ones are trusted.</p>
      </div>

      {canEdit && (
        <Card className="p-4">
          <form onSubmit={submit} noValidate className="space-y-3">
            {formError && <Alert variant="error">{formError}</Alert>}

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <Field label="Type" htmlFor="fl-type">
                <SelectInput
                  id="fl-type"
                  value={form.type}
                  onChange={set('type')}
                  options={[
                    { value: 'phone', label: 'Phone' },
                    { value: 'address', label: 'Address' },
                  ]}
                />
              </Field>

              <Field label="Value" required htmlFor="fl-value" error={errors.value} className="lg:col-span-2">
                <TextInput
                  id="fl-value"
                  maxLength={255}
                  placeholder={form.type === 'phone' ? '01712345678' : 'Full or partial address'}
                  value={form.value}
                  error={errors.value}
                  onChange={set('value')}
                />
              </Field>

              <Field label="List" htmlFor="fl-list">
                <SelectInput id="fl-list" value={form.listType} onChange={set('listType')} options={LIST_OPTIONS} />
              </Field>

              <Field label="Reason (optional)" htmlFor="fl-reason" error={errors.reason}>
                <TextInput id="fl-reason" maxLength={255} value={form.reason} error={errors.reason} onChange={set('reason')} />
              </Field>
            </div>

            <div className="flex justify-end">
              <Button type="submit" size="sm" loading={add.isPending}>
                <Plus className="size-4" aria-hidden="true" />
                Save entry
              </Button>
            </div>
          </form>
        </Card>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search value…"
            aria-label="Search fraud lists"
            className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary-500 focus:outline-none focus:ring-4 focus:ring-primary-500/15"
          />
        </div>

        <SelectInput
          aria-label="Filter by list"
          className="w-44"
          value={listType}
          onChange={(event) => setListType(event.target.value)}
          options={[{ value: '', label: 'All lists' }, ...LIST_OPTIONS]}
        />
      </div>

      {query.isError && !query.data ? (
        <Alert variant="error">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{parseApiError(query.error, 'Could not load the fraud lists.').message}</span>
            <Button variant="secondary" size="sm" onClick={() => query.refetch()}>
              Try again
            </Button>
          </div>
        </Alert>
      ) : (
        <Card className="overflow-hidden">
          {!query.isPending && items.length === 0 ? (
            <div className="flex flex-col items-center px-6 py-14 text-center">
              <SearchX className="size-9 text-slate-300" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold text-slate-700">No entries found.</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className={cn('min-w-full text-left transition-opacity', query.isPlaceholderData && 'opacity-60')}>
                  <thead className="border-b border-slate-100 bg-slate-50/70">
                    <tr>
                      {['Type', 'Value', 'List', 'Reason', 'Added by', 'Added', ''].map((header) => (
                        <th key={header} className="whitespace-nowrap px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {query.isPending
                      ? Array.from({ length: 6 }, (_, row) => (
                          <tr key={row}>
                            <td colSpan={7} className="px-4 py-4">
                              <div className="h-4 w-full animate-pulse rounded bg-slate-200/70" />
                            </td>
                          </tr>
                        ))
                      : items.map((entry) => (
                          <tr key={entry.id}>
                            <td className="px-4 py-3 text-sm capitalize text-slate-700">{entry.type}</td>
                            <td className="max-w-xs break-words px-4 py-3 text-sm font-semibold text-slate-900">{entry.value}</td>
                            <td className="px-4 py-3">
                              <span
                                className={cn(
                                  'inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset',
                                  entry.listType === 'blacklist' ? 'bg-red-50 text-red-700 ring-red-600/20' : 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
                                )}
                              >
                                {entry.listType === 'blacklist' ? 'Blacklist' : 'Whitelist'}
                              </span>
                            </td>
                            <td className="max-w-xs break-words px-4 py-3 text-sm text-slate-600">{entry.reason ?? '—'}</td>
                            <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-600">{entry.createdBy?.name ?? '—'}</td>
                            <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">{formatDateTime(entry.createdAt)}</td>
                            <td className="px-4 py-3 text-right">
                              {canEdit && (
                                <button
                                  type="button"
                                  onClick={() => setToDelete(entry)}
                                  aria-label={`Remove ${entry.value}`}
                                  className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                                >
                                  <Trash2 className="size-4" />
                                </button>
                              )}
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
        open={Boolean(toDelete)}
        danger
        title="Remove this entry?"
        message={toDelete ? `"${toDelete.value}" will no longer be ${toDelete.listType === 'blacklist' ? 'blocked' : 'trusted'}.` : ''}
        confirmLabel="Remove"
        loading={remove.isPending}
        onConfirm={() => remove.mutate(toDelete.id)}
        onClose={() => setToDelete(null)}
      />
    </div>
  );
}