import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { fetchBanners } from '@/api/catalog';
import HeroSlider from '@/components/home/HeroSlider';
import SmartLink from '@/components/ui/SmartLink';
import useSettings from '@/hooks/useSettings';
import { assetUrl } from '@/lib/assets';

/** Headline + calls to action on the left, banner slider (or a branded orb when there are no banners) on the right. */
export default function HeroSection({ hasStory }) {
  const { settings } = useSettings();
  const { store, hero } = settings;

  const { data: banners = [] } = useQuery({
    queryKey: ['banners', 'slider'],
    queryFn: () => fetchBanners('slider'),
    staleTime: 5 * 60_000,
  });

  const slides = useMemo(
    () =>
      banners
        .filter((banner) => banner.imageUrls)
        .map((banner) => ({
          id: banner.id,
          src: banner.imageUrls.large,
          mobileSrc: banner.mobileImageUrls?.medium ?? null,
          alt: banner.title || store.name,
          href: banner.linkUrl || null,
        })),
    [banners, store.name]
  );

  const title = hero.title || store.name;
  const text = hero.text || store.slogan;
  const eyebrow = store.name && store.name !== title ? store.name : 'Welcome';
  const logo = assetUrl(store.logo, 'md');

  return (
    <section className="sf-container pt-4 sm:pt-6">
      <div className="sf-hero">
        <div className="sf-hero__copy">
          <span className="sf-hero__eyebrow">{eyebrow}</span>
          {title && <h1>{title}</h1>}
          {text && <p className="sf-hero__text">{text}</p>}

          <div className="flex flex-wrap gap-3 pt-2">
            <SmartLink to="/shop" className="sf-btn sf-btn--primary sf-btn--lg">
              {hero.primaryLabel}
              <ArrowRight className="size-4" aria-hidden="true" />
            </SmartLink>
            {hero.secondaryLabel && hasStory && (
              <a href="#story" className="sf-btn sf-btn--ghost sf-btn--lg">
                {hero.secondaryLabel}
              </a>
            )}
          </div>
        </div>

        <div className="sf-hero__visual">
          {slides.length > 0 ? (
            <HeroSlider slides={slides} />
          ) : (
            <div className="sf-orb" aria-hidden="true">
              <span className="sf-orb__ring" />
              <span className="sf-orb__core">
                {logo ? <img src={logo} alt="" /> : <b>{(store.name || 'S').slice(0, 1).toUpperCase()}</b>}
              </span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}