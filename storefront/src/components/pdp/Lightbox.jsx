import { useEffect } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import useBodyLock from '@/hooks/useBodyLock';

/** Full-screen image viewer. `images`: [{ urls: { large }, alt? }]. Arrow keys and Escape work. */
export default function Lightbox({ images, index, onIndexChange, onClose, label }) {
  useBodyLock(true);
  const count = images.length;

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

  return (
    <div className="pdp-lightbox" role="dialog" aria-modal="true" aria-label={label} onClick={onClose}>
      <button type="button" className="pdp-lightbox__btn pdp-lightbox__close" onClick={onClose} aria-label="Close">
        <X className="size-5" aria-hidden="true" />
      </button>

      {count > 1 && (
        <button
          type="button"
          className="pdp-lightbox__btn pdp-lightbox__prev"
          onClick={(event) => {
            stop(event);
            onIndexChange((index - 1 + count) % count);
          }}
          aria-label="Previous image"
        >
          <ChevronLeft className="size-6" aria-hidden="true" />
        </button>
      )}

      <img src={image.urls?.large} alt={image.alt || label} className="pdp-lightbox__img" onClick={stop} />

      {count > 1 && (
        <button
          type="button"
          className="pdp-lightbox__btn pdp-lightbox__next"
          onClick={(event) => {
            stop(event);
            onIndexChange((index + 1) % count);
          }}
          aria-label="Next image"
        >
          <ChevronRight className="size-6" aria-hidden="true" />
        </button>
      )}

      {count > 1 && (
        <span className="pdp-lightbox__count" aria-live="polite">
          {index + 1} / {count}
        </span>
      )}
    </div>
  );
}
