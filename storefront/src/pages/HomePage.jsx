import ClosingCta from '@/components/home/ClosingCta';
import FlashSection from '@/components/home/FlashSection';
import CategoryTiles from '@/components/home/CategoryTiles';
import HeroSection from '@/components/home/HeroSection';
import ProductSection from '@/components/home/ProductSection';
import ReviewsSection from '@/components/home/ReviewsSection';
import StorySection from '@/components/home/StorySection';
import TrustStrip from '@/components/home/TrustStrip';
import useSettings from '@/hooks/useSettings';

/** Home: hero, trust strip, categories, best sellers, flash sale, story, new arrivals, reviews, closing call to action. */
export default function HomePage() {
  const { settings } = useSettings();
  const { title, text, points } = settings.story;
  const hasStory = Boolean(title || text || points.length);

  return (
    <>
      <HeroSection hasStory={hasStory} />
      <TrustStrip />
      <CategoryTiles />
      <ProductSection
        eyebrow="Customer favourites"
        title="Best sellers"
        params={{ featured: true, limit: 10, sort: 'featured' }}
        priorityCount={2}
      />
      <FlashSection />
      <StorySection />
      <ProductSection eyebrow="Just in" title="New arrivals" params={{ limit: 10, sort: 'newest' }} />
      <ReviewsSection />
      <ClosingCta />
    </>
  );
}