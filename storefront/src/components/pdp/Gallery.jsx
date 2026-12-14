import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Expand } from 'lucide-react';
import Lightbox from '@/components/pdp/Lightbox';
import { cn } from '@/lib/utils';

/**
 * Product images: swipe on touch, arrows, thumbnails, and a full-screen viewer.
 * thumbs: "bottom" (strip under the image) | "side" (column beside it on large screens) | "left" (rail on the left at every size).
 * badge: one text chip on the top left. overlay: any content stacked on the top right (see ImageBadges).
 */
export default function Gallery({ images, name, index, onIndexChange, badge, overlay, thumbs = 'bottom', className }) {
  const [open, setOpen] = useState(false);
  const touch = useRef(null);

  const count = images.length;
  const current = images[index] ?? images[0] ?? null;
  const go = (step) => onIndexChange((index + step + count) % count);

  const onTouchStart = (event) => {
    const point = event.changedTouches[0];
    touch.current = { x: point.clientX, y: point.clientY, swiped: false };
  };

  const onTouchEnd = (event) => {
    const start = touch.current;
    if (!start || count < 2) return;

    const point = event.changedTouches[0];
    const dx = point.clientX - start.x;
    const dy = point.clientY - start.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
      start.swiped = true;
      go(dx < 0 ? 1 : -1);
    }
  };

  const onOpen = () => {
    // A swipe also ends in a click: do not open the viewer for it.
    if (touch.current?.swiped) {
      touch.current = null;
      return;
    }
    if (current) setOpen(true);
  };

  return (
    <div className={cn('pdp-gallery', thumbs === 'side' && 'pdp-gallery--side', thumbs === 'left' && 'pdp-gallery--left', className)}>
      <div className="pdp-gallery__stage" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <button type="button" className="pdp-gallery__main" onClick={onOpen} disabled={!current} aria-label="Open image viewer">
          {current?.urls ? (
            <img
              src={current.urls.medium}
              srcSet={`${current.urls.medium} 800w, ${current.urls.large} 1600w`}
              sizes="(min-width:1024px) 46vw, 100vw"
              alt={current.alt || name}
              width="800"
              height="800"
              fetchPriority="high"
              decoding="async"
            />
          ) : (
            <span className="pdp-gallery__ph" aria-hidden="true">
              {name.slice(0, 1).toUpperCase()}
            </span>
          )}
        </button>

        {badge && <span className="pdp-gallery__badge">{badge}</span>}
        {overlay && <div className="pdp-gallery__overlay">{overlay}</div>}
        {current && (
          <span className="pdp-gallery__zoom" aria-hidden="true">
            <Expand className="size-4" />
          </span>
        )}

        {count > 1 && (
          <>
            <button type="button" className="pdp-gallery__nav pdp-gallery__nav--prev" onClick={() => go(-1)} aria-label="Previous image">
              <ChevronLeft className="size-5" aria-hidden="true" />
            </button>
            <button type="button" className="pdp-gallery__nav pdp-gallery__nav--next" onClick={() => go(1)} aria-label="Next image">
              <ChevronRight className="size-5" aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      {count > 1 && (
        <div className="pdp-gallery__thumbs sf-noscrollbar">
          {images.map((image, position) => (
            <button
              key={image.file}
              type="button"
              className={cn('pdp-gallery__thumb', position === index && 'is-active')}
              onClick={() => onIndexChange(position)}
              aria-label={`Show image ${position + 1} of ${count}`}
              aria-current={position === index ? 'true' : undefined}
            >
              <img src={image.urls?.thumb} alt="" width="96" height="96" loading="lazy" decoding="async" />
            </button>
          ))}
        </div>
      )}

      {open && (
        <Lightbox images={images} index={index} onIndexChange={onIndexChange} onClose={() => setOpen(false)} label={name} />
      )}
    </div>
  );
}
