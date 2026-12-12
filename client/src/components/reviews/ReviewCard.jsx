import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, EyeOff, Pencil, ShieldCheck, Trash2, UserRound } from 'lucide-react';
import { PhotoStrip } from '@/components/reviews/ReviewPhotos';
import { StarRating } from '@/components/reviews/StarRating';
import Avatar from '@/components/ui/Avatar';
import Button from '@/components/ui/Button';
import Tag from '@/components/ui/Tag';
import { Checkbox } from '@/components/ui/fields';
import { formatDateTime, timeAgo } from '@/lib/format';
import { cn } from '@/lib/utils';

const LONG_TEXT = 240;

function ProductChip({ product }) {
  if (!product) return <span className="text-xs text-slate-400">Product removed</span>;

  return (
    <Link
      to={`/products/${product.id}/edit`}
      className="inline-flex max-w-full items-center gap-2 rounded-md border border-slate-200 bg-white py-1 pl-1 pr-2.5 text-xs font-medium text-slate-600 transition hover:border-primary-300 hover:text-primary-700"
    >
      {product.image ? (
        <img src={product.image} alt="" className="size-6 shrink-0 rounded object-cover" loading="lazy" />
      ) : (
        <span className="size-6 shrink-0 rounded bg-slate-100" aria-hidden="true" />
      )}
      <span className="truncate">{product.name}</span>
    </Link>
  );
}

/**
 * One review. Pending ones get an amber edge so the moderation queue is easy to scan;
 * the primary action (Approve / Unpublish) sits on the right, edit and delete are icon buttons.
 */
export default function ReviewCard({ review, selectable, selected, canEdit, canDelete, busy, onSelect, onApprove, onReject, onEdit, onDelete, onOpenPhoto }) {
  const [expanded, setExpanded] = useState(false);

  const long = (review.body?.length ?? 0) > LONG_TEXT;
  const body = review.body ?? '';

  return (
    <li
      className={cn(
        'relative flex gap-3 border-l-[3px] px-4 py-4 transition-colors sm:gap-4',
        review.isApproved ? 'border-l-transparent' : 'border-l-amber-400 bg-amber-50/30',
        selected && 'bg-primary-50/50',
        busy && 'opacity-60'
      )}
    >
      {selectable && (
        <div className="pt-1">
          <Checkbox aria-label={`Select review by ${review.reviewerName}`} checked={selected} onChange={() => onSelect(review.id)} />
        </div>
      )}

      <Avatar name={review.reviewerName} src={review.avatar} size="lg" className="hidden sm:inline-flex" />

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-sm font-semibold text-slate-900">{review.reviewerName}</span>

          {review.isVerifiedPurchase && (
            <Tag color="green" title="Marked as a verified purchase">
              <ShieldCheck className="size-3" aria-hidden="true" />
              Verified
            </Tag>
          )}
          {review.user && (
            <Tag color="slate" title={`Signed-in customer: ${review.user.name}`}>
              <UserRound className="size-3" aria-hidden="true" />
              Account
            </Tag>
          )}
          <Tag color={review.isApproved ? 'sky' : 'amber'}>{review.isApproved ? 'Published' : 'Pending'}</Tag>

          <time dateTime={review.createdAt} title={formatDateTime(review.createdAt)} className="text-xs text-slate-400 sm:ml-auto">
            {timeAgo(review.createdAt)} ago
          </time>
        </div>

        <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <StarRating value={review.rating} size="md" />
          {review.title && <h3 className="text-sm font-semibold text-slate-800">{review.title}</h3>}
        </div>

        {body && (
          <div className="mt-1.5">
            <p className={cn('whitespace-pre-line break-words text-sm leading-relaxed text-slate-600', long && !expanded && 'line-clamp-3')}>{body}</p>
            {long && (
              <button type="button" onClick={() => setExpanded((value) => !value)} className="mt-0.5 text-xs font-semibold text-primary-600 hover:text-primary-700">
                {expanded ? 'Show less' : 'Read more'}
              </button>
            )}
          </div>
        )}

        <PhotoStrip photos={review.photos} onOpen={(index) => onOpenPhoto(review.photos, index)} className="mt-2.5" />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <ProductChip product={review.product} />

          {(canEdit || canDelete) && (
            <div className="flex items-center gap-1">
              {canEdit &&
                (review.isApproved ? (
                  <Button variant="secondary" size="sm" disabled={busy} onClick={() => onReject(review)}>
                    <EyeOff className="size-4" aria-hidden="true" />
                    Unpublish
                  </Button>
                ) : (
                  <Button size="sm" disabled={busy} onClick={() => onApprove(review)}>
                    <Check className="size-4" aria-hidden="true" />
                    Approve
                  </Button>
                ))}

              {canEdit && (
                <button
                  type="button"
                  onClick={() => onEdit(review)}
                  aria-label={`Edit review by ${review.reviewerName}`}
                  className="rounded-md p-2 text-slate-400 transition hover:bg-slate-100 hover:text-primary-600"
                >
                  <Pencil className="size-4" aria-hidden="true" />
                </button>
              )}
              {canDelete && (
                <button
                  type="button"
                  onClick={() => onDelete(review)}
                  aria-label={`Delete review by ${review.reviewerName}`}
                  className="rounded-md p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

export function ReviewSkeleton({ rows = 4 }) {
  return Array.from({ length: rows }, (_, index) => (
    <li key={index} className="flex gap-4 border-l-[3px] border-l-transparent px-4 py-4">
      <div className="hidden size-12 shrink-0 animate-pulse rounded-full bg-slate-200/70 sm:block" />
      <div className="flex-1 space-y-2.5">
        <div className="h-4 w-40 animate-pulse rounded bg-slate-200/70" />
        <div className="h-4 w-28 animate-pulse rounded bg-slate-200/70" />
        <div className="h-4 w-full max-w-xl animate-pulse rounded bg-slate-200/70" />
        <div className="h-4 w-2/3 max-w-md animate-pulse rounded bg-slate-200/70" />
      </div>
    </li>
  ));
}
