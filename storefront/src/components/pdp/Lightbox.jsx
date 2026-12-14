import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import useBodyLock from '@/hooks/useBodyLock';
import { cn } from '@/lib/utils';

/**
 * Full-screen image viewer. `images`: [{ urls: { thumb, large }, alt? }].
 * Click the image to zoom (scroll or drag to pan), click again to fit. Arrow keys and Escape work.
 */
export default function Lightbox({ images, index, onIndexChange, onClose, label }) {
  useBodyLock(true);
  const count = images.length;

  // Zoom belongs to one image: moving to another one starts fitted again.
  const [zoomedIndex, setZoomedIndex] = useState(null);
  const zoomed = zoomedIndex === index;

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
      else if (event.key === 'ArrowRight' && count > 1) onIndexChange((index + 1) % count);
      else if (event.key === 'ArrowLeft' && count > 1) onIndexChange((index - 1 + count) % count);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [count, index, onClose, onIndexChange]);

  const image = images[index];
  if (!image) return null;

  const stop = (event) => event.stopPropagation();
  const toggleZoom = (event) => {
    stop(event);
    setZoomedIndex(zoomed ? null : index);
  };
  const go = (step) => (event) => {
    stop(event);
    onIndexChange((index + step + count) % count);
  };

  return (
    <div className="pdp-lightbox" role="dialog" aria-modal="true" aria-label={label} onClick={onClose}>
      <button type="button" className="pdp-lightbox__btn pdp-lightbox__close" onClick={onClose} aria-label="Close">
        <X className="size-5" aria-hidden="true" />
      </button>

      <div className="pdp-lightbox__stage" onClick={stop}>
        {zoomed ? (
          <div className="pdp-lightbox__pan">
            <img src={image.urls?.large} alt={image.alt || label} className="pdp-lightbox__img is-zoomed" onClick={toggleZoom} />
          </div>
        ) : (
          <img src={image.urls?.large} alt={image.alt || label} className="pdp-lightbox__img" onClick={toggleZoom} />
        )}

        {count > 1 && !zoomed && (
          <>
            <button type="button" className="pdp-lightbox__btn pdp-lightbox__prev" onClick={go(-1)} aria-label="Previous image">
              <ChevronLeft className="size-6" aria-hidden="true" />
            </button>
            <button type="button" className="pdp-lightbox__btn pdp-lightbox__next" onClick={go(1)} aria-label="Next image">
              <ChevronRight className="size-6" aria-hidden="true" />
            </button>
          </>
        )}

        {!zoomed && (
          <span className="pdp-lightbox__hint" aria-hidden="true">
            <Search className="size-3" />
            Click to zoom
          </span>
        )}
      </div>

      {count > 1 && (
        <div className="pdp-lightbox__thumbs" onClick={stop}>
          {images.map((item, position) => (
            <button
              key={item.urls?.thumb ?? position}
              type="button"
              className={cn(position === index && 'is-active')}
              onClick={() => onIndexChange(position)}
              aria-label={`Show image ${position + 1} of ${count}`}
              aria-current={position === index ? 'true' : undefined}
            >
              <img src={item.urls?.thumb} alt="" width="56" height="56" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
