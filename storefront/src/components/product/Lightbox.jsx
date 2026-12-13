import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, X, ZoomIn } from 'lucide-react';
import useBodyLock from '@/hooks/useBodyLock';
import { cn } from '@/lib/utils';

/** Full-screen image viewer. images: [{ src, thumb, alt }]. Arrow keys / swipe to move, click the image to zoom. */
export default function Lightbox({ images, index, onIndex, onClose }) {
  const [zoom, setZoom] = useState(null); // { x, y } while zoomed in
  const startX = useRef(null);
  const closeRef = useRef(null);
  const count = images.length;

  useBodyLock(true);

  const go = (next) => {
    setZoom(null);
    onIndex((next + count) % count);
  };

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowLeft') go(index - 1);
      if (event.key === 'ArrowRight') go(index + 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, count]);

  const toggleZoom = (event) => {
    if (zoom) return setZoom(null);
    const box = event.currentTarget.getBoundingClientRect();
    setZoom({ x: ((event.clientX - box.left) / box.width) * 100, y: ((event.clientY - box.top) / box.height) * 100 });
  };

  const moveZoom = (event) => {
    if (!zoom) return;
    const box = event.currentTarget.getBoundingClientRect();
    setZoom({ x: ((event.clientX - box.left) / box.width) * 100, y: ((event.clientY - box.top) / box.height) * 100 });
  };

  const current = images[index];
  if (!current) return null;

  return createPortal(
    <div className="sf-lb" role="dialog" aria-modal="true" aria-label="Image viewer">
      <div className="sf-lb__top">
        <span className="text-sm font-semibold text-white/80">
          {index + 1} / {count}
        </span>
        <button ref={closeRef} type="button" onClick={onClose} className="sf-lb__btn" aria-label="Close viewer">
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>

      <div
        className="sf-lb__stage"
        onPointerDown={(event) => {
          startX.current = event.clientX;
        }}
        onPointerUp={(event) => {
          if (startX.current === null || zoom) return;
          const delta = event.clientX - startX.current;
          startX.current = null;
          if (Math.abs(delta) > 50) go(index + (delta < 0 ? 1 : -1));
        }}
      >
        <img
          key={current.src}
          src={current.src}
          alt={current.alt}
          draggable="false"
          onClick={toggleZoom}
          onPointerMove={moveZoom}
          className={cn('sf-lb__img', zoom ? 'cursor-zoom-out' : 'cursor-zoom-in')}
          style={zoom ? { transform: 'scale(2.2)', transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
        />
        {!zoom && count > 1 && (
          <>
            <button type="button" onClick={() => go(index - 1)} className="sf-lb__btn sf-lb__nav sf-lb__nav--prev" aria-label="Previous image">
              <ChevronLeft className="size-6" aria-hidden="true" />
            </button>
            <button type="button" onClick={() => go(index + 1)} className="sf-lb__btn sf-lb__nav sf-lb__nav--next" aria-label="Next image">
              <ChevronRight className="size-6" aria-hidden="true" />
            </button>
          </>
        )}
        {!zoom && (
          <span className="sf-lb__hint">
            <ZoomIn className="size-3.5" aria-hidden="true" /> Click to zoom
          </span>
        )}
      </div>

      {count > 1 && (
        <div className="sf-lb__thumbs sf-noscrollbar">
          {images.map((image, position) => (
            <button
              key={image.src}
              type="button"
              onClick={() => go(position)}
              aria-label={`Show image ${position + 1}`}
              aria-current={position === index}
              className={cn(position === index && 'is-on')}
            >
              <img src={image.thumb ?? image.src} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>,
    document.body
  );
}