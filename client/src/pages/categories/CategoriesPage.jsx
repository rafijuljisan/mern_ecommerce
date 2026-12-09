import { useCallback, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FolderTree, Plus, RefreshCw } from 'lucide-react';
import {
  CATEGORIES_KEY,
  buildCategoryRows,
  deleteCategory,
  fetchCategories,
  reorderCategories,
  updateCategory,
} from '@/api/categories';
import CategoriesTable from '@/components/categories/CategoriesTable';
import CategoryFormModal from '@/components/categories/CategoryFormModal';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { useAuth } from '@/hooks/useAuth';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useToast } from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

const EMPTY = [];

export default function CategoriesPage() {
  usePageTitle('Categories');

  const { can } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [editor, setEditor] = useState(null); // { category?: row, parentId?: string }
  const [confirm, setConfirm] = useState(null); // row to delete

  const canCreate = can('categories.create');
  const canEdit = can('categories.edit');
  const canDelete = can('categories.delete');

  const listQuery = useQuery({ queryKey: CATEGORIES_KEY, queryFn: fetchCategories });
  const categories = listQuery.data ?? EMPTY;
  const rows = useMemo(() => buildCategoryRows(categories), [categories]);

  const closeEditor = useCallback(() => setEditor(null), []);

  const toggleMutation = useMutation({
    mutationFn: ({ id, changes }) => updateCategory(id, changes),
    onSuccess: (saved) => {
      queryClient.setQueryData(CATEGORIES_KEY, (old) => (old ? old.map((row) => (row.id === saved.id ? saved : row)) : old));
    },
    onError: (error) => toast.error(parseApiError(error, 'Could not update the category.').message),
  });

  const reorderMutation = useMutation({
    mutationFn: reorderCategories,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CATEGORIES_KEY }),
    onError: (error) => toast.error(parseApiError(error, 'Could not change the order.').message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => deleteCategory(id),
    onSuccess: () => {
      toast.success('Category deleted.');
      setConfirm(null);
      queryClient.invalidateQueries({ queryKey: CATEGORIES_KEY });
    },
    onError: (error) => {
      toast.error(parseApiError(error, 'Could not delete the category.').message);
      setConfirm(null);
    },
  });

  const pendingKey = toggleMutation.isPending ? `${toggleMutation.variables.id}:${toggleMutation.variables.field}` : null;
  const isPending = (id, field) => pendingKey === `${id}:${field}`;

  const onToggle = (row, field) => toggleMutation.mutate({ id: row.id, field, changes: { [field]: !row[field] } });

  const onMove = (row, direction) => {
    const ids = [...row.siblingIds];
    const target = row.index + direction;
    if (target < 0 || target >= ids.length) return;

    [ids[row.index], ids[target]] = [ids[target], ids[row.index]];
    reorderMutation.mutate({ parentId: row.levelParentId, ids });
  };

  // The server refuses these deletions too; checking here saves a pointless confirm dialog.
  const requestDelete = (row) => {
    if (row.hasChildren) {
      toast.error('This category has sub-categories. Move or delete them first.');
      return;
    }
    if (row.productsCount > 0) {
      toast.error(`This category still has ${formatNumber(row.productsCount)} product${row.productsCount === 1 ? '' : 's'}. Move or delete them first.`);
      return;
    }
    setConfirm(row);
  };

  const showEmpty = !listQuery.isPending && rows.length === 0;

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Categories</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {listQuery.data
              ? `${formatNumber(categories.length)} categor${categories.length === 1 ? 'y' : 'ies'}. Use the arrows to change the order shown in the store.`
              : 'Organise your catalogue.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => listQuery.refetch()}
            disabled={listQuery.isFetching}
            aria-label="Refresh categories"
          >
            <RefreshCw className={cn('size-4', listQuery.isFetching && 'animate-spin')} aria-hidden="true" />
          </Button>

          {canCreate && (
            <Button size="sm" onClick={() => setEditor({})}>
              <Plus className="size-4" aria-hidden="true" />
              Add category
            </Button>
          )}
        </div>
      </div>

      {listQuery.isError && !listQuery.data ? (
        <Alert variant="error">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{parseApiError(listQuery.error, 'Could not load categories.').message}</span>
            <Button variant="secondary" size="sm" onClick={() => listQuery.refetch()}>
              Try again
            </Button>
          </div>
        </Alert>
      ) : (
        <div className="overflow-hidden rounded-md border border-slate-200 bg-white">
          {showEmpty ? (
            <div className="flex flex-col items-center px-6 py-14 text-center">
              <FolderTree className="size-9 text-slate-300" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold text-slate-700">No categories yet</p>
              <p className="mt-1 text-xs text-slate-500">Create your first category to organise products.</p>
              {canCreate && (
                <Button size="sm" className="mt-4" onClick={() => setEditor({})}>
                  <Plus className="size-4" aria-hidden="true" />
                  Add category
                </Button>
              )}
            </div>
          ) : (
            <CategoriesTable
              rows={rows}
              loading={listQuery.isPending}
              dimmed={listQuery.isFetching && !listQuery.isPending}
              canCreate={canCreate}
              canEdit={canEdit}
              canDelete={canDelete}
              reordering={reorderMutation.isPending}
              isPending={isPending}
              onToggle={onToggle}
              onMove={onMove}
              onAddChild={(row) => setEditor({ parentId: row.id })}
              onEdit={(row) => setEditor({ category: row })}
              onDelete={requestDelete}
            />
          )}
        </div>
      )}

      {editor && (
        <CategoryFormModal
          key={editor.category?.id ?? `new-${editor.parentId ?? 'root'}`}
          category={editor.category}
          defaultParentId={editor.parentId ?? ''}
          rows={categories}
          onClose={closeEditor}
        />
      )}

      <ConfirmDialog
        open={Boolean(confirm)}
        danger
        loading={deleteMutation.isPending}
        title="Delete category?"
        message={confirm ? `“${confirm.name}” and its image will be permanently deleted. This cannot be undone.` : ''}
        confirmLabel="Delete"
        onClose={() => setConfirm(null)}
        onConfirm={() => deleteMutation.mutate(confirm.id)}
      />
    </div>
  );
}