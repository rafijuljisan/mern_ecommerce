import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import SmartLink from '@/components/ui/SmartLink';
import { cn } from '@/lib/utils';

const INTERVAL = 5500;
const SWIPE = 45;

/** Cross-fading banner slider: autoplay (pauses on hover / hidden tab), dots, arrows, swipe, keyboard. */
export default function HeroSlider({ slides }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const startX = useRef(null);
  const count = slides.length;

  const go = useCallback((next) => setIndex((current) => (next + count) % count), [count]);

  useEffect(() => {
    if (count < 2 || paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') setIndex((current) => (current + 1) % count);
    }, INTERVAL);
    return () => clearInterval(timer);
  }, [count, paused, index]);

  const onKeyDown = (event) => {
    if (event.key === 'ArrowLeft') go(index - 1);
    if (event.key === 'ArrowRight') go(index + 1);
  };

  const onPointerUp = (event) => {
    if (startX.current === null) return;
    const delta = event.clientX - startX.current;
    startX.current = null;
    if (Math.abs(delta) > SWIPE) go(index + (delta < 0 ? 1 : -1));
  };

  return (
    <div
      className="sf-slider"
      role="region"
      aria-roledescription="carousel"
      aria-label="Featured offers"
      tabIndex={0}
      onKeyDown={onKeyDown}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onPointerDown={(event) => {
        startX.current = event.clientX;
      }}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        startX.current = null;
      }}
    >
      {slides.map((slide, position) => {
        const picture = (
          <picture>
            {slide.mobileSrc && <source media="(max-width: 767px)" srcSet={slide.mobileSrc} />}
            <img
              src={slide.src}
              alt={slide.alt}
              draggable="false"
              loading={position === 0 ? 'eager' : 'lazy'}
              fetchPriority={position === 0 ? 'high' : undefined}
              decoding="async"
            />
          </picture>
        );

        return (
          <div
            key={slide.id}
            className={cn('sf-slide', position === index && 'is-active')}
            role="group"
            aria-roledescription="slide"
            aria-label={`${position + 1} of ${count}`}
            aria-hidden={position !== index}
          >
            {slide.href ? (
              <SmartLink to={slide.href} tabIndex={position === index ? 0 : -1}>
                {picture}
              </SmartLink>
            ) : (
              picture
            )}
          </div>
        );
      })}

      {count > 1 && (
        <>
          <button type="button" className="sf-slider__nav sf-slider__nav--prev" onClick={() => go(index - 1)} aria-label="Previous slide">
            <ChevronLeft className="size-5" aria-hidden="true" />
          </button>
          <button type="button" className="sf-slider__nav sf-slider__nav--next" onClick={() => go(index + 1)} aria-label="Next slide">
            <ChevronRight className="size-5" aria-hidden="true" />
          </button>

          <div className="sf-slider__dots">
            {slides.map((slide, position) => (
              <button
                key={slide.id}
                type="button"
                aria-label={`Go to slide ${position + 1}`}
                aria-current={position === index}
                onClick={() => go(position)}
                className={cn(position === index && 'is-on')}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}