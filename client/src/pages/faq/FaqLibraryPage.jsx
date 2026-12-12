import { useCallback, useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, Plus, RefreshCw } from 'lucide-react';
import { FAQ_LIBRARY_KEY, deleteFaq, fetchFaqLibrary } from '@/api/faqLibrary';
import FaqFormModal from '@/components/faq/FaqFormModal';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import PageHeader from '@/components/ui/PageHeader';
import Pagination from '@/components/ui/Pagination';
import SearchInput from '@/components/ui/SearchInput';
import { EmptyState, RowActions, SkeletonRows, Th } from '@/components/ui/TableParts';
import Tag from '@/components/ui/Tag';
import { useAuth } from '@/hooks/useAuth';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useToast } from '@/hooks/useToast';
import { useUrlFilters } from '@/hooks/useUrlFilters';
import { parseApiError } from '@/lib/errors';
import { formatNumber, timeAgo } from '@/lib/format';
import { cn } from '@/lib/utils';

const FILTER_KEYS = ['search'];

export default function FaqLibraryPage() {
  usePageTitle('FAQ Library');

  const { can } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const canManage = can('dashboard.view'); // same gate as Laravel's /admin/faq-library

  const { filters, page, limit, patch, apiParams } = useUrlFilters(FILTER_KEYS);
  const [editor, setEditor] = useState(null); // { faq? } while the modal is open
  const [confirm, setConfirm] = useState(null);

  const listQuery = useQuery({
    queryKey: [...FAQ_LIBRARY_KEY, 'list', apiParams],
    queryFn: () => fetchFaqLibrary(apiParams),
    placeholderData: keepPreviousData,
  });

  const items = listQuery.data?.items ?? [];
  const meta = listQuery.data?.meta;
  const search = filters.search ?? '';
  const commitSearch = useCallback((value) => patch({ search: value }), [patch]);

  useEffect(() => {
    if (meta && page > meta.totalPages) patch({ page: meta.totalPages }, { keepPage: true });
  }, [meta, page, patch]);

  const removal = useMutation({
    mutationFn: (faq) => deleteFaq(faq.id),
    onSuccess: ({ unlinked }) => {
      toast.success(unlinked ? `FAQ deleted. ${unlinked} product FAQ${unlinked === 1 ? '' : 's'} kept their text.` : 'FAQ deleted.');
      setConfirm(null);
      queryClient.invalidateQueries({ queryKey: FAQ_LIBRARY_KEY });
    },
    onError: (error) => {
      toast.error(parseApiError(error, 'Could not delete the FAQ.').message);
      setConfirm(null);
    },
  });

  return (
    <div className="space-y-3">
      <PageHeader
        title="FAQ Library"
        subtitle={meta ? `${formatNumber(meta.total)} reusable FAQ${meta.total === 1 ? '' : 's'}${search ? ' match your search' : ''}.` : 'Write an answer once, reuse it on any product.'}
      >
        <Button variant="secondary" size="sm" onClick={() => listQuery.refetch()} disabled={listQuery.isFetching} aria-label="Refresh FAQs">
          <RefreshCw className={cn('size-4', listQuery.isFetching && 'animate-spin')} aria-hidden="true" />
        </Button>
        {canManage && (
          <Button size="sm" onClick={() => setEditor({})}>
            <Plus className="size-4" aria-hidden="true" />
            Add FAQ
          </Button>
        )}
      </PageHeader>

      <SearchInput value={search} onCommit={commitSearch} placeholder="Search questions and answers…" />

      {listQuery.isError && !listQuery.data ? (
        <Alert variant="error">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{parseApiError(listQuery.error, 'Could not load the FAQ library.').message}</span>
            <Button variant="secondary" size="sm" onClick={() => listQuery.refetch()}>
              Try again
            </Button>
          </div>
        </Alert>
      ) : (
        <div className="overflow-hidden rounded-md border border-slate-200 bg-white">
          {!listQuery.isPending && items.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title={search ? 'No FAQs match your search' : 'Your FAQ library is empty'}
              text={search ? 'Try different words.' : 'Add the questions customers ask most, then insert them into products in one click.'}
            >
              {!search && canManage && (
                <Button size="sm" onClick={() => setEditor({})}>
                  <Plus className="size-4" aria-hidden="true" />
                  Add FAQ
                </Button>
              )}
            </EmptyState>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className={cn('w-full min-w-[720px] text-left text-sm transition-opacity', listQuery.isPlaceholderData && 'opacity-60')}>
                  <thead className="border-b border-slate-200 bg-slate-50">
                    <tr>
                      <Th>Question</Th>
                      <Th align="center">Used in</Th>
                      <Th>Updated</Th>
                      <Th className="w-20" />
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {listQuery.isPending ? (
                      <SkeletonRows columns={4} />
                    ) : (
                      items.map((faq) => (
                        <tr key={faq.id} className="align-top transition-colors hover:bg-slate-50">
                          <td className="max-w-xl px-3 py-3">
                            {canManage ? (
                              <button type="button" onClick={() => setEditor({ faq })} className="text-left text-sm font-semibold text-slate-900 hover:text-primary-600">
                                {faq.question}
                              </button>
                            ) : (
                              <p className="text-sm font-semibold text-slate-900">{faq.question}</p>
                            )}
                            <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-slate-500">{faq.answer}</p>
                          </td>

                          <td className="whitespace-nowrap px-3 py-3 text-center">
                            {faq.usageCount > 0 ? <Tag color="sky">{formatNumber(faq.usageCount)} product FAQ{faq.usageCount === 1 ? '' : 's'}</Tag> : <span className="text-xs text-slate-400">Not used yet</span>}
                          </td>

                          <td className="whitespace-nowrap px-3 py-3 text-xs text-slate-500">{timeAgo(faq.updatedAt)} ago</td>

                          <td className="px-3 py-2.5">
                            <RowActions
                              name={`FAQ “${faq.question}”`}
                              canEdit={canManage}
                              canDelete={canManage}
                              onEdit={() => setEditor({ faq })}
                              onDelete={() => setConfirm(faq)}
                            />
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {meta && (
                <Pagination
                  page={meta.page}
                  totalPages={meta.totalPages}
                  total={meta.total}
                  limit={limit}
                  onPage={(next) => {
                    patch({ page: next }, { keepPage: true });
                    document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  onLimit={(next) => patch({ limit: next })}
                />
              )}
            </>
          )}
        </div>
      )}

      {editor && <FaqFormModal key={editor.faq?.id ?? 'new'} faq={editor.faq} onClose={() => setEditor(null)} />}

      <ConfirmDialog
        open={Boolean(confirm)}
        danger
        loading={removal.isPending}
        title="Delete this FAQ?"
        message={
          confirm
            ? confirm.usageCount > 0
              ? `“${confirm.question}” is removed from the library. The ${confirm.usageCount} product FAQ${confirm.usageCount === 1 ? '' : 's'} copied from it keep their text.`
              : `“${confirm.question}” will be removed from the library.`
            : ''
        }
        confirmLabel="Delete"
        onClose={() => setConfirm(null)}
        onConfirm={() => removal.mutate(confirm)}
      />
    </div>
  );
}
