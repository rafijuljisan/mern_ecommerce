import { useCallback, useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, CheckCircle2, Clock, EyeOff, MessageSquareText, Plus, RefreshCw, Star, Trash2, X } from 'lucide-react';
import {
  REVIEWS_KEY,
  REVIEW_LIST_KEY,
  approveReview,
  bulkReviews,
  deleteReview,
  fetchReviews,
  rejectReview,
} from '@/api/reviews';
import ReviewCard, { ReviewSkeleton } from '@/components/reviews/ReviewCard';
import ReviewFormModal from '@/components/reviews/ReviewFormModal';
import { PhotoLightbox } from '@/components/reviews/ReviewPhotos';
import { StarRating } from '@/components/reviews/StarRating';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import PageHeader from '@/components/ui/PageHeader';
import Pagination from '@/components/ui/Pagination';
import SearchInput from '@/components/ui/SearchInput';
import { EmptyState } from '@/components/ui/TableParts';
import { Checkbox, SelectInput } from '@/components/ui/fields';
import { DEFAULT_REVIEW_TAB, REVIEW_RATING_FILTER, REVIEW_SORTS, REVIEW_TABS } from '@/config/reviews';
import { useAuth } from '@/hooks/useAuth';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useToast } from '@/hooks/useToast';
import { useUrlFilters } from '@/hooks/useUrlFilters';
import { parseApiError } from '@/lib/errors';
import { formatNumber } from '@/lib/format';
import { statusStyle } from '@/lib/status';
import { cn } from '@/lib/utils';

const FILTER_KEYS = ['status', 'search', 'rating', 'sort'];
const EMPTY = [];

const plural = (count, word) => `${formatNumber(count)} ${word}${count === 1 ? '' : 's'}`;

function StatTile({ icon: Icon, label, value, tone, onClick, active, children }) {
  const Tag = onClick ? 'button' : 'div';

  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      aria-pressed={onClick ? active : undefined}
      className={cn(
        'flex items-center gap-3 rounded-md border bg-white p-3.5 text-left transition',
        onClick && 'hover:border-slate-300 hover:shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500',
        active ? 'border-primary-300 ring-1 ring-primary-200' : 'border-slate-200'
      )}
    >
      <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-lg', tone)}>
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block text-xs font-medium text-slate-500">{label}</span>
        <span className="flex items-center gap-2 text-xl font-bold tabular-nums text-slate-900">{value}</span>
        {children}
      </span>
    </Tag>
  );
}

export default function ReviewsPage() {
  usePageTitle('Product Reviews');

  const { can } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const canEdit = can('product-reviews.edit');
  const canDelete = can('product-reviews.delete');
  const selectable = canEdit || canDelete;

  const { filters, page, limit, patch, clear, apiParams } = useUrlFilters(FILTER_KEYS);
  const status = filters.status ?? DEFAULT_REVIEW_TAB;
  const params = useMemo(() => ({ ...apiParams, status }), [apiParams, status]);

  const [selected, setSelected] = useState(() => new Set());
  const [editor, setEditor] = useState(null); // { review? } while the form is open
  const [confirm, setConfirm] = useState(null); // { kind: 'one', review } | { kind: 'bulk' }
  const [lightbox, setLightbox] = useState({ photos: EMPTY, index: null });

  const listQuery = useQuery({
    queryKey: [...REVIEW_LIST_KEY, params],
    queryFn: () => fetchReviews(params),
    placeholderData: keepPreviousData,
  });

  const items = listQuery.data?.items ?? EMPTY;
  const meta = listQuery.data?.meta;
  const counts = meta?.counts;
  const hasFilters = Boolean(filters.search || filters.rating || filters.sort);

  // A selection belongs to the page it was made on.
  const paramsKey = JSON.stringify(params);
  useEffect(() => setSelected(new Set()), [paramsKey]);

  // Moderating the last row of the last page leaves an empty page: step back.
  useEffect(() => {
    if (meta && page > meta.totalPages) patch({ page: meta.totalPages }, { keepPage: true });
  }, [meta, page, patch]);

  const commitSearch = useCallback((search) => patch({ search }), [patch]);
  const invalidate = () => queryClient.invalidateQueries({ queryKey: REVIEWS_KEY });
  const fail = (fallback) => (error) => toast.error(parseApiError(error, fallback).message);

  const moderation = useMutation({
    mutationFn: ({ review, action }) => (action === 'approve' ? approveReview(review.id) : rejectReview(review.id)),
    onSuccess: (_saved, { action }) => {
      toast.success(action === 'approve' ? 'Review approved and published.' : 'Review unpublished.');
      invalidate();
    },
    onError: fail('Could not update the review.'),
  });

  const removal = useMutation({
    mutationFn: (review) => deleteReview(review.id),
    onSuccess: () => {
      toast.success('Review deleted.');
      setConfirm(null);
      invalidate();
    },
    onError: (error) => {
      setConfirm(null);
      fail('Could not delete the review.')(error);
    },
  });

  const bulk = useMutation({
    mutationFn: ({ action }) => bulkReviews({ action, ids: [...selected] }),
    onSuccess: ({ affected }, { action }) => {
      const verb = { approve: 'approved', reject: 'unpublished', delete: 'deleted' }[action];
      toast.success(`${plural(affected, 'review')} ${verb}.`);
      setSelected(new Set());
      setConfirm(null);
      invalidate();
    },
    onError: (error) => {
      setConfirm(null);
      fail('The bulk action failed.')(error);
    },
  });

  const busyId = moderation.isPending ? moderation.variables.review.id : removal.isPending ? removal.variables.id : null;

  const allSelected = items.length > 0 && selected.size === items.length;
  const toggleOne = (id) =>
    setSelected((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(items.map((review) => review.id)));

  const showTab = (key) => patch({ status: key === DEFAULT_REVIEW_TAB ? '' : key });

  const emptyCopy =
    status === 'pending' && !hasFilters
      ? { icon: CheckCircle2, title: 'You’re all caught up', text: 'There are no reviews waiting for approval.' }
      : hasFilters
        ? { icon: MessageSquareText, title: 'No reviews match these filters', text: 'Try another search or remove a filter.' }
        : { icon: MessageSquareText, title: 'No reviews yet', text: 'Reviews from your customers will show up here.' };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Product Reviews"
        subtitle={counts ? `${plural(counts.pending, 'review')} waiting for approval · ${plural(counts.all, 'review')} in total.` : 'Approve, edit and manage customer reviews.'}
      >
        <Button variant="secondary" size="sm" onClick={() => listQuery.refetch()} disabled={listQuery.isFetching} aria-label="Refresh reviews">
          <RefreshCw className={cn('size-4', listQuery.isFetching && 'animate-spin')} aria-hidden="true" />
        </Button>
        {canEdit && (
          <Button size="sm" onClick={() => setEditor({})}>
            <Plus className="size-4" aria-hidden="true" />
            Add review
          </Button>
        )}
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile icon={Clock} label="Pending approval" value={counts ? formatNumber(counts.pending) : '–'} tone="bg-amber-50 text-amber-600" active={status === 'pending'} onClick={() => showTab('pending')} />
        <StatTile icon={Check} label="Published" value={counts ? formatNumber(counts.approved) : '–'} tone="bg-emerald-50 text-emerald-600" active={status === 'approved'} onClick={() => showTab('approved')} />
        <StatTile icon={MessageSquareText} label="All reviews" value={counts ? formatNumber(counts.all) : '–'} tone="bg-slate-100 text-slate-600" active={status === 'all'} onClick={() => showTab('all')} />
        <StatTile icon={Star} label="Average rating" value={counts ? (counts.approved ? counts.averageRating.toFixed(1) : '–') : '–'} tone="bg-amber-50 text-amber-500">
          {counts?.approved > 0 && <StarRating value={counts.averageRating} size="xs" />}
        </StatTile>
      </div>

      <div className="-mx-4 overflow-x-auto px-4 pb-1 lg:mx-0 lg:px-0" role="tablist" aria-label="Review status">
        <div className="flex w-max gap-1.5">
          {REVIEW_TABS.map(({ key, label, color }) => {
            const active = status === key;
            const count = counts ? { pending: counts.pending, approved: counts.approved, all: counts.all }[key] : undefined;

            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => showTab(key)}
                className={cn(
                  'inline-flex items-center gap-2 whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium transition',
                  active ? 'bg-slate-900 text-white shadow-sm' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 hover:text-slate-900'
                )}
              >
                {color && <span className={cn('size-2 rounded-full', statusStyle(color).bar)} aria-hidden="true" />}
                {label}
                {count !== undefined && (
                  <span className={cn('rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-none', active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500')}>
                    {formatNumber(count)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <SearchInput value={filters.search ?? ''} onCommit={commitSearch} placeholder="Search reviewer, review text or product…" />
        <SelectInput className="w-36" aria-label="Rating" options={REVIEW_RATING_FILTER} value={filters.rating ?? ''} onChange={(event) => patch({ rating: event.target.value })} />
        <SelectInput
          className="w-40"
          aria-label="Sort"
          options={REVIEW_SORTS}
          value={filters.sort ?? 'newest'}
          onChange={(event) => patch({ sort: event.target.value === 'newest' ? '' : event.target.value })}
        />
        {hasFilters && (
          <button type="button" onClick={() => patch({ search: '', rating: '', sort: '' })} className="text-xs font-semibold text-slate-500 transition hover:text-slate-800">
            Clear filters
          </button>
        )}
      </div>

      {listQuery.isError && !listQuery.data ? (
        <Alert variant="error">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{parseApiError(listQuery.error, 'Could not load reviews.').message}</span>
            <Button variant="secondary" size="sm" onClick={() => listQuery.refetch()}>
              Try again
            </Button>
          </div>
        </Alert>
      ) : (
        <div className="overflow-hidden rounded-md border border-slate-200 bg-white">
          {!listQuery.isPending && items.length === 0 ? (
            <EmptyState {...emptyCopy}>
              {hasFilters && (
                <Button variant="secondary" size="sm" onClick={clear}>
                  Clear filters
                </Button>
              )}
            </EmptyState>
          ) : (
            <>
              {selectable && (
                <div className="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-2 border-b border-slate-100 bg-slate-50/70 px-4 py-2">
                  <Checkbox aria-label="Select all reviews on this page" checked={allSelected} indeterminate={selected.size > 0 && !allSelected} disabled={listQuery.isPending} onChange={toggleAll} />

                  {selected.size === 0 ? (
                    <span className="text-xs font-medium text-slate-500">Select all on this page</span>
                  ) : (
                    <>
                      <span className="text-sm font-semibold text-slate-800">{selected.size} selected</span>
                      <div className="ml-1 flex flex-wrap items-center gap-1.5">
                        {canEdit && (
                          <>
                            <Button size="sm" loading={bulk.isPending && bulk.variables.action === 'approve'} disabled={bulk.isPending} onClick={() => bulk.mutate({ action: 'approve' })}>
                              <Check className="size-4" aria-hidden="true" />
                              Approve
                            </Button>
                            <Button variant="secondary" size="sm" loading={bulk.isPending && bulk.variables.action === 'reject'} disabled={bulk.isPending} onClick={() => bulk.mutate({ action: 'reject' })}>
                              <EyeOff className="size-4" aria-hidden="true" />
                              Unpublish
                            </Button>
                          </>
                        )}
                        {canDelete && (
                          <Button variant="secondary" size="sm" disabled={bulk.isPending} onClick={() => setConfirm({ kind: 'bulk' })} className="text-red-600 hover:bg-red-50">
                            <Trash2 className="size-4" aria-hidden="true" />
                            Delete
                          </Button>
                        )}
                        <Button variant="ghost" size="sm" disabled={bulk.isPending} onClick={() => setSelected(new Set())}>
                          <X className="size-4" aria-hidden="true" />
                          Clear
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              )}

              <ul className={cn('divide-y divide-slate-100 transition-opacity', listQuery.isPlaceholderData && 'opacity-60')}>
                {listQuery.isPending ? (
                  <ReviewSkeleton />
                ) : (
                  items.map((review) => (
                    <ReviewCard
                      key={review.id}
                      review={review}
                      selectable={selectable}
                      selected={selected.has(review.id)}
                      canEdit={canEdit}
                      canDelete={canDelete}
                      busy={busyId === review.id}
                      onSelect={toggleOne}
                      onApprove={(row) => moderation.mutate({ review: row, action: 'approve' })}
                      onReject={(row) => moderation.mutate({ review: row, action: 'reject' })}
                      onEdit={(row) => setEditor({ review: row })}
                      onDelete={(row) => setConfirm({ kind: 'one', review: row })}
                      onOpenPhoto={(photos, index) => setLightbox({ photos, index })}
                    />
                  ))
                )}
              </ul>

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

      {editor && <ReviewFormModal key={editor.review?.id ?? 'new'} review={editor.review} onClose={() => setEditor(null)} />}

      <PhotoLightbox photos={lightbox.photos} index={lightbox.index} onIndex={(index) => setLightbox((current) => ({ ...current, index }))} onClose={() => setLightbox({ photos: EMPTY, index: null })} />

      <ConfirmDialog
        open={Boolean(confirm)}
        danger
        loading={removal.isPending || bulk.isPending}
        title={confirm?.kind === 'bulk' ? `Delete ${plural(selected.size, 'review')}?` : 'Delete this review?'}
        message={
          confirm?.kind === 'bulk'
            ? 'The selected reviews and their photos will be permanently deleted, and the product ratings will be recalculated.'
            : confirm
              ? `The review by ${confirm.review.reviewerName} and its photos will be permanently deleted. The product rating is recalculated.`
              : ''
        }
        confirmLabel="Delete"
        onClose={() => setConfirm(null)}
        onConfirm={() => (confirm.kind === 'bulk' ? bulk.mutate({ action: 'delete' }) : removal.mutate(confirm.review))}
      />
    </div>
  );
}
