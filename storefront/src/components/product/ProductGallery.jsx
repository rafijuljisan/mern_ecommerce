import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, Zap } from 'lucide-react';
import Lightbox from '@/components/product/Lightbox';
import { cn } from '@/lib/utils';

/** Main image with hover-zoom, swipe, arrows, thumbnails and a full-screen viewer. `variantImage` jumps to a variant's photo. */
export default function ProductGallery({ product, variantImage }) {
  const items = useMemo(() => {
    const list = (product.images ?? []).filter((image) => image.urls).map((image) => ({ urls: image.urls, alt: image.alt || product.name }));
    if (list.length === 0 && product.image) list.push({ urls: product.image, alt: product.imageAlt || product.name });
    if (variantImage && !list.some((item) => item.urls.medium === variantImage.medium)) list.push({ urls: variantImage, alt: product.name });
    return list;
  }, [product, variantImage]);

  const [index, setIndex] = useState(0);
  const [viewer, setViewer] = useState(false);
  const downX = useRef(null);
  const count = items.length;

  useEffect(() => {
    if (!variantImage) return;
    const found = items.findIndex((item) => item.urls.medium === variantImage.medium);
    if (found >= 0) setIndex(found);
  }, [variantImage, items]);

  const go = (next) => setIndex((next + count) % count);

  const onMove = (event) => {
    const box = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty('--zx', `${((event.clientX - box.left) / box.width) * 100}%`);
    event.currentTarget.style.setProperty('--zy', `${((event.clientY - box.top) / box.height) * 100}%`);
  };

  const onUp = (event) => {
    if (downX.current === null) return;
    const delta = event.clientX - downX.current;
    downX.current = null;
    if (Math.abs(delta) > 45 && count > 1) go(index + (delta < 0 ? 1 : -1));
    else if (Math.abs(delta) < 8) setViewer(true);
  };

  if (count === 0) {
    return (
      <div className="sf-pg">
        <div className="sf-pg__main grid place-items-center">
          <span className="font-display text-7xl font-extrabold text-accent-300" aria-hidden="true">
            {product.name.slice(0, 1).toUpperCase()}
          </span>
        </div>
      </div>
    );
  }

  const badge = product.flashActive
    ? { text: product.discountPercent > 0 ? `${product.discountPercent}% off` : 'Flash sale', hot: true }
    : product.discountPercent > 0
      ? { text: `−${product.discountPercent}%`, hot: false }
      : null;

  return (
    <div className="sf-pg">
      <div
        className="sf-pg__main"
        onPointerMove={onMove}
        onPointerDown={(event) => {
          downX.current = event.clientX;
        }}
        onPointerUp={onUp}
        onPointerCancel={() => {
          downX.current = null;
        }}
      >
        {items.map((item, position) => (
          <img
            key={item.urls.medium}
            src={item.urls.large}
            srcSet={`${item.urls.medium} 800w, ${item.urls.large} 1600w`}
            sizes="(min-width:1024px) 50vw, 100vw"
            alt={item.alt}
            draggable="false"
            loading={position === 0 ? 'eager' : 'lazy'}
            fetchPriority={position === 0 ? 'high' : undefined}
            decoding="async"
            className={cn(position === index && 'is-active')}
          />
        ))}

        {badge && (
          <span className={cn('sf-badge absolute left-3 top-3 z-10', badge.hot && 'sf-badge--hot')}>
            {badge.hot && <Zap className="size-3" aria-hidden="true" />}
            {badge.text}
          </span>
        )}

        <span className="sf-pg__expand" aria-hidden="true">
          <Maximize2 className="size-4" />
        </span>

        {count > 1 && (
          <>
            <button
              type="button"
              className="sf-slider__nav sf-slider__nav--prev"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={() => go(index - 1)}
              aria-label="Previous image"
            >
              <ChevronLeft className="size-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="sf-slider__nav sf-slider__nav--next"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={() => go(index + 1)}
              aria-label="Next image"
            >
              <ChevronRight className="size-5" aria-hidden="true" />
            </button>
            <span className="sf-pg__count">
              {index + 1} / {count}
            </span>
          </>
        )}
      </div>

      {count > 1 && (
        <div className="sf-pg__thumbs sf-noscrollbar" role="tablist" aria-label="Product images">
          {items.map((item, position) => (
            <button
              key={item.urls.medium}
              type="button"
              role="tab"
              aria-selected={position === index}
              aria-label={`Image ${position + 1}`}
              onClick={() => setIndex(position)}
              className={cn(position === index && 'is-on')}
            >
              <img src={item.urls.thumb} alt="" loading="lazy" draggable="false" />
            </button>
          ))}
        </div>
      )}

      {viewer && (
        <Lightbox
          images={items.map((item) => ({ src: item.urls.large, thumb: item.urls.thumb, alt: item.alt }))}
          index={index}
          onIndex={setIndex}
          onClose={() => setViewer(false)}
        />
      )}
    </div>
  );
}