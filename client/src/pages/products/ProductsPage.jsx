import { useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PackageSearch, Plus, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CATEGORIES_KEY, categoryLabel, fetchCategories, flattenCategories } from '@/api/categories';
import { PRODUCT_LIST_KEY, bulkProducts, deleteProduct, fetchProducts, toggleProduct } from '@/api/products';
import ProductsTable from '@/components/products/ProductsTable';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import Pagination from '@/components/ui/Pagination';
import SearchInput from '@/components/ui/SearchInput';
import { SelectInput } from '@/components/ui/fields';
import { FEATURED_OPTIONS, PRODUCT_STATUSES, STOCK_OPTIONS, VISIBILITY_OPTIONS } from '@/config/products';
import { useAuth } from '@/hooks/useAuth';
import { useProductFilters } from '@/hooks/useProductFilters';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useToast } from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

const STATUS_TABS = [{ value: '', label: 'All' }, ...PRODUCT_STATUSES];

const BULK_ACTIONS = [
  { action: 'activate', label: 'Show in store' },
  { action: 'deactivate', label: 'Hide' },
  { action: 'feature', label: 'Feature' },
  { action: 'unfeature', label: 'Unfeature' },
];

export default function ProductsPage() {
  usePageTitle('Products');

  const { can } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { filters, page, limit, sortKey, order, patch, clear, toggleSort, apiParams } = useProductFilters();

  const [selected, setSelected] = useState(() => new Set());
  const [confirm, setConfirm] = useState(null); // { ids: string[], label: string }

  const canEdit = can('products.edit');
  const canDelete = can('products.delete');

  const listQuery = useQuery({
    queryKey: [...PRODUCT_LIST_KEY, apiParams],
    queryFn: () => fetchProducts(apiParams),
    placeholderData: keepPreviousData,
  });

  const categoriesQuery = useQuery({ queryKey: CATEGORIES_KEY, queryFn: fetchCategories, staleTime: 5 * 60_000, retry: false });

  const categoryOptions = useMemo(
    () => [{ value: '', label: 'All categories' }, ...flattenCategories(categoriesQuery.data ?? []).map((c) => ({ value: c.id, label: categoryLabel(c) }))],
    [categoriesQuery.data]
  );

  const items = listQuery.data?.items ?? [];
  const meta = listQuery.data?.meta;
  const hasFilters = Object.keys(filters).length > 0;

  // A different page or filter shows different rows: drop the selection.
  const paramKey = JSON.stringify(apiParams);
  useEffect(() => {
    setSelected(new Set());
  }, [paramKey]);

  const toggleMutation = useMutation({
    mutationFn: ({ id, kind }) => toggleProduct(id, kind),
    onSuccess: (result) => {
      queryClient.setQueriesData({ queryKey: PRODUCT_LIST_KEY }, (old) =>
        old ? { ...old, items: old.items.map((item) => (item.id === result.id ? { ...item, ...result } : item)) } : old
      );
    },
    onError: (error) => toast.error(parseApiError(error, 'Could not update the product.').message),
  });

  const bulkMutation = useMutation({
    mutationFn: bulkProducts,
    onSuccess: (result) => {
      toast.success(`${result.affected} product${result.affected === 1 ? '' : 's'} updated.`);
      setSelected(new Set());
      queryClient.invalidateQueries({ queryKey: PRODUCT_LIST_KEY });
    },
    onError: (error) => toast.error(parseApiError(error, 'Could not update the selected products.').message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (ids) => {
      if (ids.length === 1) {
        await deleteProduct(ids[0]);
        return { affected: 1 };
      }
      return bulkProducts({ action: 'delete', ids });
    },
    onSuccess: (result) => {
      toast.success(`${result.affected} product${result.affected === 1 ? '' : 's'} deleted.`);
      setConfirm(null);
      setSelected(new Set());
      queryClient.invalidateQueries({ queryKey: PRODUCT_LIST_KEY });
    },
    onError: (error) => {
      toast.error(parseApiError(error, 'Could not delete.').message);
      setConfirm(null);
    },
  });

  const pendingKey = toggleMutation.isPending ? `${toggleMutation.variables.id}:${toggleMutation.variables.kind}` : null;
  const isPending = (id, kind) => pendingKey === `${id}:${kind}`;

  const toggleOne = (id) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const toggleAll = () =>
    setSelected((current) => (items.every((item) => current.has(item.id)) ? new Set() : new Set(items.map((item) => item.id))));

  const goToPage = (next) => {
    patch({ page: next > 1 ? next : '' }, { keepPage: true });
    document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const refresh = () => {
    listQuery.refetch();
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Products</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {meta ? `${formatNumber(meta.total)} product${meta.total === 1 ? '' : 's'}${hasFilters ? ' match your filters' : ' in your catalogue'}.` : 'Manage your catalogue.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={refresh} disabled={listQuery.isFetching} aria-label="Refresh products">
            <RefreshCw className={cn('size-4', listQuery.isFetching && 'animate-spin')} aria-hidden="true" />
          </Button>

          {can('products.create') && (
            <Link
              to="/products/new"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary-600 px-3 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-700"
            >
              <Plus className="size-4" aria-hidden="true" />
              Add product
            </Link>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5" role="tablist" aria-label="Product status">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.value || 'all'}
              type="button"
              role="tab"
              aria-selected={(filters.status ?? '') === tab.value}
              onClick={() => patch({ status: tab.value })}
              className={cn(
                'rounded px-3 py-1 text-xs font-semibold transition',
                (filters.status ?? '') === tab.value ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <SearchInput value={filters.search ?? ''} onCommit={(search) => patch({ search })} placeholder="Search name, slug, tag or SKU…" />
        <SelectInput className="w-44" aria-label="Category" options={categoryOptions} value={filters.category ?? ''} onChange={(e) => patch({ category: e.target.value })} />
        <SelectInput className="w-36" aria-label="Stock" options={STOCK_OPTIONS} value={filters.stock ?? ''} onChange={(e) => patch({ stock: e.target.value })} />
        <SelectInput className="w-40" aria-label="Visibility" options={VISIBILITY_OPTIONS} value={filters.isActive ?? ''} onChange={(e) => patch({ isActive: e.target.value })} />
        <SelectInput className="w-36" aria-label="Featured" options={FEATURED_OPTIONS} value={filters.isFeatured ?? ''} onChange={(e) => patch({ isFeatured: e.target.value })} />

        {hasFilters && (
          <button type="button" onClick={clear} className="text-xs font-semibold text-slate-500 transition hover:text-slate-800">
            Clear filters
          </button>
        )}
      </div>

      {listQuery.isError && !listQuery.data ? (
        <Alert variant="error">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{parseApiError(listQuery.error, 'Could not load products.').message}</span>
            <Button variant="secondary" size="sm" onClick={() => listQuery.refetch()}>
              Try again
            </Button>
          </div>
        </Alert>
      ) : (
        <div className="overflow-hidden rounded-md border border-slate-200 bg-white">
          {selected.size > 0 && (
            <div className="flex flex-wrap items-center gap-2 border-b border-primary-100 bg-primary-50 px-3 py-2">
              <span className="text-sm font-semibold text-primary-800">{selected.size} selected</span>

              {canEdit &&
                BULK_ACTIONS.map(({ action, label }) => (
                  <Button
                    key={action}
                    variant="secondary"
                    size="sm"
                    disabled={bulkMutation.isPending}
                    onClick={() => bulkMutation.mutate({ action, ids: [...selected] })}
                  >
                    {label}
                  </Button>
                ))}

              {canDelete && (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => setConfirm({ ids: [...selected], label: `${selected.size} selected product${selected.size === 1 ? '' : 's'}` })}
                >
                  Delete
                </Button>
              )}

              <button type="button" onClick={() => setSelected(new Set())} className="ml-auto text-xs font-semibold text-primary-700 hover:text-primary-900">
                Clear selection
              </button>
            </div>
          )}

          {!listQuery.isPending && items.length === 0 ? (
            <div className="flex flex-col items-center px-6 py-14 text-center">
              <PackageSearch className="size-9 text-slate-300" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold text-slate-700">{hasFilters ? 'No products match these filters' : 'No products yet'}</p>
              <p className="mt-1 text-xs text-slate-500">{hasFilters ? 'Try removing a filter or searching for something else.' : 'Add your first product to start selling.'}</p>
              {hasFilters ? (
                <Button variant="secondary" size="sm" className="mt-4" onClick={clear}>
                  Clear filters
                </Button>
              ) : (
                can('products.create') && (
                  <Link to="/products/new" className="mt-4 inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary-600 px-3 text-sm font-semibold text-white hover:bg-primary-700">
                    <Plus className="size-4" aria-hidden="true" />
                    Add product
                  </Link>
                )
              )}
            </div>
          ) : (
            <>
              <ProductsTable
                products={items}
                loading={listQuery.isPending}
                dimmed={listQuery.isPlaceholderData}
                selected={selected}
                onToggle={toggleOne}
                onToggleAll={toggleAll}
                sortKey={sortKey}
                order={order}
                onSort={toggleSort}
                canEdit={canEdit}
                canDelete={canDelete}
                isPending={isPending}
                onToggleActive={(id) => toggleMutation.mutate({ id, kind: 'active' })}
                onToggleFeatured={(id) => toggleMutation.mutate({ id, kind: 'featured' })}
                onDelete={(product) => setConfirm({ ids: [product.id], label: `“${product.name}”` })}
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
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirm)}
        danger
        loading={deleteMutation.isPending}
        title="Delete products?"
        message={confirm ? `${confirm.label} will be permanently deleted together with ${confirm.ids.length === 1 ? 'its images' : 'their images'}. Existing orders keep their own copy of the items. This cannot be undone.` : ''}
        confirmLabel="Delete"
        onClose={() => setConfirm(null)}
        onConfirm={() => deleteMutation.mutate(confirm.ids)}
      />
    </div>
  );
}