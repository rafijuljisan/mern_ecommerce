import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import SmartLink from '@/components/ui/SmartLink';
import { cn } from '@/lib/utils';

const SWIPE = 45;
const LEAVE_MS = 1100; // a little longer than the exit animation in hero.css

/** Gradient colours for one slide: the admin override first, then the colours picked from the image. */
function slideColors(slide) {
  const first = slide.colorA || slide.autoColorA || null;
  const second = slide.colorB || slide.autoColorB || first;
  return first ? { '--c1': first, '--c2': second } : {};
}

/**
 * Product reveal hero. The products ride on a circular orbit: only the one at the top is visible,
 * then it travels down and away to the bottom left while the next one sweeps in from the bottom right.
 * The text on the left changes together with the product.
 */
export default function HeroReveal({ slides, options, fallback, hasStory }) {
  const count = slides.length;
  const [view, setView] = useState({ index: 0, prev: null });
  const [paused, setPaused] = useState(false);
  const startX = useRef(null);

  const current = view.index < count ? view.index : 0;
  const { prev } = view;

  const move = useCallback(
    (resolve) =>
      setView((state) => {
        const next = ((resolve(state.index) % count) + count) % count;
        return next === state.index ? state : { index: next, prev: state.index };
      }),
    [count]
  );

  const go = useCallback((target) => move(() => target), [move]);
  const step = useCallback((delta) => move((index) => index + delta), [move]);

  // Once the exit animation is over the previous slide goes back to the hidden state.
  useEffect(() => {
    if (prev === null) return undefined;
    const timer = setTimeout(() => setView((state) => (state.prev === prev ? { ...state, prev: null } : state)), LEAVE_MS);
    return () => clearTimeout(timer);
  }, [prev, view.index]);

  useEffect(() => {
    if (count < 2 || paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') step(1);
    }, options.interval * 1000);
    return () => clearInterval(timer);
  }, [count, paused, view.index, options.interval, step]);

  const onKeyDown = (event) => {
    if (event.key === 'ArrowLeft') step(-1);
    if (event.key === 'ArrowRight') step(1);
  };

  const onPointerUp = (event) => {
    if (startX.current === null) return;
    const delta = event.clientX - startX.current;
    startX.current = null;
    if (Math.abs(delta) > SWIPE) step(delta < 0 ? 1 : -1);
  };

  return (
    <div
      className="sf-rvhero"
      data-bg={options.background}
      data-reveal={options.reveal}
      data-shadow={options.shadow ? 'true' : 'false'}
      role="region"
      aria-roledescription="carousel"
      aria-label="Featured products"
      tabIndex={0}
      onKeyDown={onKeyDown}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {options.background !== 'theme' &&
        slides.map((slide, position) => (
          <span
            key={slide.id}
            className={cn('sf-rv-bg', position === current && 'is-active')}
            style={slideColors(slide)}
            aria-hidden="true"
          />
        ))}

      <div className="sf-rv-copy">
        {slides.map((slide, position) => {
          const active = position === current;
          const Heading = position === 0 ? 'h1' : 'h2';
          const eyebrow = slide.eyebrow || fallback.eyebrow;
          const title = slide.heading || fallback.title;
          const text = slide.text || fallback.text;
          const primaryLabel = slide.ctaLabel || fallback.primaryLabel;
          const primaryTo = slide.ctaUrl || slide.href || '/shop';
          const hasSecond = Boolean(slide.cta2Label && slide.cta2Url);

          return (
            <div key={slide.id} className={cn('sf-rv-text', active && 'is-active')} aria-hidden={!active} inert={!active}>
              {eyebrow && <span className="sf-rv-eyebrow">{eyebrow}</span>}
              {title && <Heading className="sf-rv-title">{title}</Heading>}
              {text && <p className="sf-rv-p">{text}</p>}

              <div className="flex flex-wrap gap-3 pt-2">
                <SmartLink to={primaryTo} className="sf-btn sf-btn--primary sf-btn--lg">
                  {primaryLabel}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </SmartLink>
                {hasSecond ? (
                  <SmartLink to={slide.cta2Url} className="sf-btn sf-btn--ghost sf-btn--lg">
                    {slide.cta2Label}
                  </SmartLink>
                ) : (
                  fallback.secondaryLabel &&
                  hasStory && (
                    <a href="#story" className="sf-btn sf-btn--ghost sf-btn--lg">
                      {fallback.secondaryLabel}
                    </a>
                  )
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div
        className="sf-rv-stage"
        onPointerDown={(event) => {
          startX.current = event.clientX;
        }}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          startX.current = null;
        }}
      >
        {slides.map((slide, position) => (
          <span
            key={slide.id}
            className={cn('sf-rv-disc', position === current && 'is-active')}
            style={slideColors(slide)}
            aria-hidden="true"
          />
        ))}
        <span className="sf-rv-ring" aria-hidden="true" />

        {slides.map((slide, position) => {
          const active = position === current;
          const leaving = prev !== null && position === prev && prev !== current;

          const picture = (
            <picture>
              {slide.mobileSrc && <source media="(max-width: 767px)" srcSet={slide.mobileSrc} />}
              <img
                className="sf-rv-img"
                src={slide.src}
                alt={slide.alt}
                draggable="false"
                decoding="async"
                loading="eager"
                fetchPriority={position === 0 ? 'high' : 'low'}
              />
            </picture>
          );

          return (
            <div
              key={slide.id}
              className={cn('sf-rv-item', active && 'is-active', leaving && 'is-leaving')}
              role="group"
              aria-roledescription="slide"
              aria-label={`${position + 1} of ${count}`}
              aria-hidden={!active}
            >
              <div className="sf-rv-prod">
                <div className="sf-rv-float">
                  {slide.href ? (
                    <SmartLink to={slide.href} tabIndex={active ? 0 : -1} className="sf-rv-link">
                      {picture}
                    </SmartLink>
                  ) : (
                    picture
                  )}
                </div>
                <span className="sf-rv-shadow" aria-hidden="true" />
              </div>
            </div>
          );
        })}
      </div>

      {count > 1 && (options.arrows || options.dots) && (
        <div className="sf-rv-controls">
          {options.arrows && (
            <button type="button" className="sf-rv-arrow" onClick={() => step(-1)} aria-label="Previous slide">
              <ChevronLeft className="size-5" aria-hidden="true" />
            </button>
          )}

          {options.dots && (
            <div className="sf-rv-dots">
              {slides.map((slide, position) => (
                <button
                  key={slide.id}
                  type="button"
                  aria-label={`Go to slide ${position + 1}`}
                  aria-current={position === current}
                  onClick={() => go(position)}
                  className={cn(position === current && 'is-on')}
                />
              ))}
            </div>
          )}

          {options.arrows && (
            <button type="button" className="sf-rv-arrow" onClick={() => step(1)} aria-label="Next slide">
              <ChevronRight className="size-5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}