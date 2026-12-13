import { useMemo, useState } from 'react';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { BadgeCheck, Camera, Loader2, PenLine } from 'lucide-react';
import { fetchProductReviews } from '@/api/catalog';
import Lightbox from '@/components/product/Lightbox';
import ReviewForm from '@/components/reviews/ReviewForm';
import EmptyState from '@/components/ui/EmptyState';
import Stars from '@/components/ui/Stars';
import { cn } from '@/lib/utils';

const PAGE = 6;
const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const SORTS = [
  { value: 'newest', label: 'Newest' },
  { value: 'highest', label: 'Highest rated' },
  { value: 'lowest', label: 'Lowest rated' },
];

function Summary({ summary, rating, onRating }) {
  const { average = 0, count = 0, breakdown = {} } = summary ?? {};

  return (
    <div className="sf-panel grid gap-6 p-5 sm:grid-cols-[auto_1fr] sm:gap-10 sm:p-6">
      <div className="text-center sm:text-left">
        <p className="text-5xl font-extrabold tracking-tight">{average.toFixed(1)}</p>
        <div className="mt-1 flex justify-center sm:justify-start">
          <Stars value={average} size={18} />
        </div>
        <p className="mt-1 text-sm text-ink-soft">{count} {count === 1 ? 'review' : 'reviews'}</p>
      </div>

      <ul className="space-y-1.5">
        {[5, 4, 3, 2, 1].map((star) => {
          const total = breakdown[star] ?? 0;
          const percent = count ? Math.round((total / count) * 100) : 0;
          return (
            <li key={star}>
              <button
                type="button"
                onClick={() => onRating(rating === star ? 0 : star)}
                aria-pressed={rating === star}
                className={cn('flex w-full items-center gap-3 rounded px-1 py-0.5 text-sm transition-colors hover:bg-sunken', rating === star && 'bg-accent-50')}
              >
                <span className="w-6 text-right font-semibold">{star}★</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-sunken">
                  <span className="block h-full rounded-full bg-warn transition-[width] duration-700" style={{ width: `${percent}%` }} />
                </span>
                <span className="w-8 text-left text-xs text-ink-faint">{total}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ReviewItem({ review, onPhoto }) {
  const name = review.name?.trim() || 'Customer';

  return (
    <article className="sf-panel space-y-3 p-5">
      <header className="flex items-center gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-accent-100 font-bold text-accent-ink" aria-hidden="true">
          {review.avatar?.thumb ? <img src={review.avatar.thumb} alt="" className="size-full object-cover" /> : name.slice(0, 1).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="flex flex-wrap items-center gap-x-2 font-bold">
            {name}
            {review.isVerifiedPurchase && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-success">
                <BadgeCheck className="size-4" aria-hidden="true" />
                Verified purchase
              </span>
            )}
          </p>
          <time className="text-xs text-ink-faint" dateTime={review.createdAt}>
            {dateFormat.format(new Date(review.createdAt))}
          </time>
        </div>
        <Stars value={review.rating} />
      </header>

      {review.title && <h4 className="font-bold">{review.title}</h4>}
      {review.body && <p className="whitespace-pre-line leading-relaxed text-ink-soft">{review.body}</p>}

      {review.photos?.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {review.photos.map((photo, index) => (
            <button key={photo.thumb} type="button" onClick={() => onPhoto(review.photos, index)} className="size-20 overflow-hidden rounded-control border border-line transition-transform hover:scale-[1.04]" aria-label="View photo">
              <img src={photo.thumb} alt="" loading="lazy" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </article>
  );
}

export default function ReviewsPanel({ product }) {
  const { slug } = product;
  const [rating, setRating] = useState(0);
  const [sort, setSort] = useState('newest');
  const [withPhotos, setWithPhotos] = useState(false);
  const [writing, setWriting] = useState(false);
  const [viewer, setViewer] = useState(null); // { photos, index }

  const query = useInfiniteQuery({
    queryKey: ['reviews', slug, { rating, sort, withPhotos }],
    queryFn: ({ pageParam }) =>
      fetchProductReviews(slug, { page: pageParam, limit: PAGE, sort, ...(rating && { rating }), ...(withPhotos && { withPhotos: true }) }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });

  const reviews = useMemo(() => query.data?.pages.flatMap((page) => page.items) ?? [], [query.data]);
  const summary = query.data?.pages[0]?.meta.summary;
  const hasAny = (summary?.count ?? product.rating.count) > 0;

  return (
    <div className="space-y-6">
      {hasAny && <Summary summary={summary} rating={rating} onRating={setRating} />}

      <div className="flex flex-wrap items-center justify-between gap-3">
        {hasAny ? (
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value)}
              aria-label="Sort reviews"
              className="h-10 rounded-control border border-line-strong bg-surface px-3 text-sm font-semibold focus:border-accent focus:outline-none"
            >
              {SORTS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              aria-pressed={withPhotos}
              onClick={() => setWithPhotos((value) => !value)}
              className={cn(
                'inline-flex h-10 items-center gap-2 rounded-control border px-3.5 text-sm font-semibold transition-colors',
                withPhotos ? 'border-accent bg-accent-50 text-accent-ink' : 'border-line-strong bg-surface text-ink-soft hover:text-ink'
              )}
            >
              <Camera className="size-4" aria-hidden="true" />
              With photos
            </button>
            {rating > 0 && (
              <button type="button" onClick={() => setRating(0)} className="text-sm font-semibold text-ink-soft underline-offset-4 hover:underline">
                Clear {rating}★ filter
              </button>
            )}
          </div>
        ) : (
          <span />
        )}

        {!writing && (
          <button type="button" onClick={() => setWriting(true)} className="sf-btn sf-btn--primary sf-btn--sm">
            <PenLine className="size-4" aria-hidden="true" />
            Write a review
          </button>
        )}
      </div>

      {writing && <ReviewForm slug={slug} onDone={() => setWriting(false)} />}

      {query.isLoading ? (
        <div className="space-y-4" aria-hidden="true">
          {[0, 1].map((row) => (
            <div key={row} className="sf-panel h-32 animate-pulse" />
          ))}
        </div>
      ) : reviews.length === 0 ? (
        <EmptyState
          title={hasAny ? 'No reviews match these filters' : 'No reviews yet'}
          text={hasAny ? 'Try a different rating or remove the photo filter.' : 'Bought this product? Be the first to share what you think.'}
        />
      ) : (
        <div className={cn('space-y-4', query.isPlaceholderData && 'opacity-60')}>
          {reviews.map((review) => (
            <ReviewItem key={review.id} review={review} onPhoto={(photos, index) => setViewer({ photos, index })} />
          ))}
          {query.hasNextPage && (
            <div className="pt-2 text-center">
              <button type="button" onClick={() => query.fetchNextPage()} disabled={query.isFetchingNextPage} className="sf-btn sf-btn--ghost">
                {query.isFetchingNextPage && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                Show more reviews
              </button>
            </div>
          )}
        </div>
      )}

      {viewer && (
        <Lightbox
          images={viewer.photos.map((photo) => ({ src: photo.large, thumb: photo.thumb, alt: 'Customer photo' }))}
          index={viewer.index}
          onIndex={(index) => setViewer((current) => ({ ...current, index }))}
          onClose={() => setViewer(null)}
        />
      )}
    </div>
  );
}