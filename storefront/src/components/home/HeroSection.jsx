import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { fetchBanners } from '@/api/catalog';
import HeroReveal from '@/components/home/HeroReveal';
import HeroSlider from '@/components/home/HeroSlider';
import SmartLink from '@/components/ui/SmartLink';
import useSettings from '@/hooks/useSettings';
import { assetUrl } from '@/lib/assets';

/** The hero's maximum width as a CSS length, from the admin "Hero width" setting. */
function heroMaxWidth(hero) {
  if (hero.width === 'full') return 'none';
  if (hero.width === 'custom') return `${hero.widthCustom}px`;
  if (hero.width === 'default') return '80rem';
  return `${hero.width}px`;
}

/**
 * Headline + calls to action on the left, the slides on the right.
 * Style "classic": cross-fading banner photos. Style "reveal": transparent product images on a circular orbit.
 * Width, padding, height and card look come from Settings > Hero slider.
 */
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
          alt: banner.heading || banner.title || store.name,
          href: banner.linkUrl || null,
          eyebrow: banner.eyebrow || '',
          heading: banner.heading || '',
          text: banner.text || '',
          ctaLabel: banner.ctaLabel || '',
          ctaUrl: banner.ctaUrl || '',
          cta2Label: banner.cta2Label || '',
          cta2Url: banner.cta2Url || '',
          colorA: banner.colorA || '',
          colorB: banner.colorB || '',
          autoColorA: banner.autoColorA || '',
          autoColorB: banner.autoColorB || '',
        })),
    [banners, store.name]
  );

  const title = hero.title || store.name;
  const text = hero.text || store.slogan;
  const eyebrow = store.name && store.name !== title ? store.name : 'Welcome';
  const logo = assetUrl(store.logo, 'md');

  const useReveal = hero.style === 'reveal' && slides.length > 0;

  return (
    <section
      className="sf-hero-wrap"
      data-full={hero.width === 'full'}
      data-card={hero.card}
      data-pad={hero.padding}
      data-height={hero.height}
      style={{ '--hero-max': heroMaxWidth(hero) }}
    >
      {useReveal ? (
        <HeroReveal
          slides={slides}
          hasStory={hasStory}
          fallback={{ eyebrow, title, text, primaryLabel: hero.primaryLabel, secondaryLabel: hero.secondaryLabel }}
          options={{
            background: hero.background,
            reveal: hero.reveal,
            shadow: hero.shadow,
            interval: hero.interval,
            arrows: hero.arrows,
            dots: hero.dots,
          }}
        />
      ) : (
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
      )}
    </section>
  );
}