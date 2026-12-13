import { useQuery } from '@tanstack/react-query';
import { BadgeCheck } from 'lucide-react';
import { fetchFeaturedReviews } from '@/api/catalog';
import Reveal from '@/components/ui/Reveal';
import SectionHeader from '@/components/ui/SectionHeader';
import Stars from '@/components/ui/Stars';

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** Latest happy-customer reviews (4 and 5 stars with text). */
export default function ReviewsSection() {
  const { data: reviews = [], isError } = useQuery({
    queryKey: ['reviews', 'featured'],
    queryFn: () => fetchFeaturedReviews(3),
    staleTime: 5 * 60_000,
  });

  if (isError || reviews.length === 0) return null;

  return (
    <section className="sf-container sf-section">
      <Reveal>
        <SectionHeader eyebrow="Reviews" title="What customers say" />
      </Reveal>

      <div className="grid gap-4 md:grid-cols-3 lg:gap-5">
        {reviews.map((review, index) => {
          const name = review.name?.trim() || 'Customer';
          return (
            <Reveal key={review.id} delay={index * 80} className="flex">
              <figure className="sf-panel flex w-full flex-col gap-4 p-5 sm:p-6">
                <Stars value={review.rating} size={16} />
                <blockquote className="line-clamp-6 flex-1 leading-relaxed text-ink">{review.body}</blockquote>
                <figcaption className="flex items-center gap-3 border-t border-line pt-4">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-100 font-bold text-accent-ink" aria-hidden="true">
                    {name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="min-w-0 text-sm leading-tight">
                    <b className="flex items-center gap-1 truncate">
                      {name}
                      {review.isVerifiedPurchase && <BadgeCheck className="size-4 shrink-0 text-success" aria-label="Verified purchase" />}
                    </b>
                    <small className="text-ink-faint">{dateFormat.format(new Date(review.createdAt))}</small>
                  </span>
                </figcaption>
              </figure>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}