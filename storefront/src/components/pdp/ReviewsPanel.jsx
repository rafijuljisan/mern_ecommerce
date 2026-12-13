import { useState } from 'react';
import { BadgeCheck, ChevronLeft, ChevronRight, PenLine } from 'lucide-react';
import Lightbox from '@/components/pdp/Lightbox';
import ReviewForm from '@/components/pdp/ReviewForm';
import Stars from '@/components/ui/Stars';
import useProductReviews from '@/hooks/useProductReviews';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 6;
const SORTS = [
  { value: 'newest', label: 'Newest' },
  { value: 'highest', label: 'Highest rated' },
  { value: 'lowest', label: 'Lowest rated' },
];
const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

function Summary({ summary, activeStar, onPick }) {
  return (
    <div className="pdp-rsum">
      <div className="pdp-rsum__score">
        <strong>{summary.average.toFixed(1)}</strong>
        <Stars value={summary.average} size={16} />
        <small>
          {summary.count} {summary.count === 1 ? 'review' : 'reviews'}
        </small>
      </div>

      <div className="pdp-rsum__bars">
        {[5, 4, 3, 2, 1].map((star) => {
          const count = summary.breakdown[star] ?? 0;
          const percent = summary.count ? Math.round((count / summary.count) * 100) : 0;
          return (
            <button
              key={star}
              type="button"
              className={cn('pdp-rbar', activeStar === star && 'is-active')}
              onClick={() => onPick(activeStar === star ? 0 : star)}
              aria-pressed={activeStar === star}
              aria-label={`${star} star reviews: ${count}`}
            >
              <span>{star}★</span>
              <i>
                <b style={{ width: `${percent}%` }} />
              </i>
              <span>{count}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ReviewItem({ review, onOpenPhoto }) {
  return (
    <article className="pdp-review">
      <header className="pdp-review__head">
        {review.avatar?.thumb ? (
          <img src={review.avatar.thumb} alt="" className="pdp-review__avatar" width="40" height="40" loading="lazy" />
        ) : (
          <span className="pdp-review__avatar" aria-hidden="true">
            {review.name.slice(0, 1).toUpperCase()}
          </span>
        )}
        <div className="min-w-0">
          <p className="pdp-review__name">
            {review.name}
            {review.isVerifiedPurchase && (
              <span className="pdp-review__verified">
                <BadgeCheck className="size-3.5" aria-hidden="true" />
                Verified purchase
              </span>
            )}
          </p>
          <div className="pdp-review__meta">
            <Stars value={review.rating} />
            <time dateTime={review.createdAt}>{dateFormat.format(new Date(review.createdAt))}</time>
          </div>
        </div>
      </header>

      {review.title && <h3 className="pdp-review__title">{review.title}</h3>}
      {review.body && <p className="pdp-review__body">{review.body}</p>}

      {review.photos.length > 0 && (
        <div className="pdp-review__photos">
          {review.photos.map((urls, index) => (
            <button key={urls.thumb} type="button" onClick={() => onOpenPhoto(review.photos, index)} aria-label={`Open review photo ${index + 1}`}>
              <img src={urls.thumb} alt="" width="64" height="64" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </article>
  );
}

export default function ReviewsPanel({ product }) {
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState('newest');
  const [star, setStar] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [viewer, setViewer] = useState(null); // { images, index }

  const { data, isLoading, isError, refetch } = useProductReviews(product.slug, {
    page,
    limit: PAGE_SIZE,
    sort,
    rating: star || undefined,
  });

  const summary = data?.meta?.summary;
  const totalPages = data?.meta?.totalPages ?? 1;
  const items = data?.items ?? [];

  const pickStar = (value) => {
    setStar(value);
    setPage(1);
  };

  return (
    <div className="pdp-reviews">
      {isLoading && <p className="pdp-muted">Loading reviews…</p>}

      {isError && (
        <p className="pdp-muted">
          Reviews could not be loaded.{' '}
          <button type="button" className="pdp-link" onClick={() => refetch()}>
            Try again
          </button>
        </p>
      )}

      {summary && summary.count > 0 && <Summary summary={summary} activeStar={star} onPick={pickStar} />}

      <div className="pdp-reviews__bar">
        {summary && summary.count > 0 ? (
          <label className="pdp-sort">
            <span className="pdp-label">Sort</span>
            <select
              value={sort}
              onChange={(event) => {
                setSort(event.target.value);
                setPage(1);
              }}
            >
              {SORTS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <span />
        )}

        <button type="button" className="sf-btn sf-btn--ghost sf-btn--sm" onClick={() => setShowForm((open) => !open)} aria-expanded={showForm}>
          <PenLine className="size-4" aria-hidden="true" />
          Write a review
        </button>
      </div>

      {showForm && <ReviewForm product={product} onClose={() => setShowForm(false)} />}

      {!isLoading && !isError && items.length === 0 && (
        <p className="pdp-muted">
          {star ? 'No reviews with this rating yet.' : 'No reviews yet. Be the first to share your experience.'}
        </p>
      )}

      {items.length > 0 && (
        <div className="pdp-reviews__list">
          {items.map((review) => (
            <ReviewItem key={review.id} review={review} onOpenPhoto={(photos, index) => setViewer({ images: photos.map((urls) => ({ urls })), index })} />
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <nav className="pdp-pager" aria-label="Reviews pages">
          <button type="button" onClick={() => setPage((value) => value - 1)} disabled={page <= 1} aria-label="Previous page">
            <ChevronLeft className="size-4" aria-hidden="true" />
          </button>
          <span>
            Page {page} of {totalPages}
          </span>
          <button type="button" onClick={() => setPage((value) => value + 1)} disabled={page >= totalPages} aria-label="Next page">
            <ChevronRight className="size-4" aria-hidden="true" />
          </button>
        </nav>
      )}

      {viewer && (
        <Lightbox
          images={viewer.images}
          index={viewer.index}
          onIndexChange={(index) => setViewer((current) => ({ ...current, index }))}
          onClose={() => setViewer(null)}
          label="Review photo"
        />
      )}
    </div>
  );
}
