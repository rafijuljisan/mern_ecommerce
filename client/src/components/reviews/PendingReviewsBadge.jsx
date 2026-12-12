import { useQuery } from '@tanstack/react-query';
import { REVIEW_SUMMARY_KEY, fetchReviewSummary } from '@/api/reviews';
import { useAuth } from '@/hooks/useAuth';

/** Amber counter for the sidebar link: how many reviews wait for approval. Hidden at zero. */
export default function PendingReviewsBadge() {
  const { can } = useAuth();
  const allowed = can('product-reviews.view');

  const query = useQuery({
    queryKey: REVIEW_SUMMARY_KEY,
    queryFn: fetchReviewSummary,
    enabled: allowed,
    refetchInterval: 60_000,
    staleTime: 30_000,
  });

  const pending = query.data?.pending ?? 0;
  if (!allowed || pending === 0) return null;

  return (
    <span
      className="shrink-0 rounded-full bg-amber-100 px-1.5 py-0.5 text-[11px] font-bold leading-none text-amber-700"
      aria-label={`${pending} reviews waiting for approval`}
    >
      {pending > 99 ? '99+' : pending}
    </span>
  );
}
