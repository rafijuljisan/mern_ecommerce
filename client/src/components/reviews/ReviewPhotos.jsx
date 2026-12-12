import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { assetUrl } from '@/lib/assets';
import { cn } from '@/lib/utils';

/** Small square thumbnails; clicking one opens the lightbox at that photo. */
export function PhotoStrip({ photos, onOpen, size = 'md', className }) {
  if (!photos?.length) return null;

  return (
    <ul className={cn('flex flex-wrap gap-1.5', className)}>
      {photos.map((photo, index) => (
        <li key={photo.file}>
          <button
            type="button"
            onClick={() => onOpen(index)}
            aria-label={`View photo ${index + 1} of ${photos.length}`}
            className={cn(
              'block overflow-hidden rounded-md border border-slate-200 bg-slate-100 transition hover:ring-2 hover:ring-primary-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500',
              size === 'sm' ? 'size-12' : 'size-16'
            )}
          >
            <img src={assetUrl(photo.file, 'thumb')} alt="" loading="lazy" className="size-full object-cover" />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Full-screen photo viewer. `index` is null while closed. Arrow keys and Esc work. */
export function PhotoLightbox({ photos, index, onIndex, onClose }) {
  const open = index !== null && photos?.length > 0;
  const count = photos?.length ?? 0;

  useEffect(() => {
    if (!open) return undefined;

    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowRight') onIndex((index + 1) % count);
      if (event.key === 'ArrowLeft') onIndex((index - 1 + count) % count);
    };
    const previousOverflow = document.body.style.overflow;

    document.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, index, count, onIndex, onClose]);

  if (!open) return null;

  const navButton = 'absolute top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-2 text-white transition hover:bg-white/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-white';

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/90 p-4" role="dialog" aria-modal="true" aria-label="Review photo">
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />

      <img src={assetUrl(photos[index].file, 'lg')} alt={`Review photo ${index + 1} of ${count}`} className="relative max-h-full max-w-full rounded-lg object-contain shadow-2xl" />

      <button type="button" onClick={onClose} aria-label="Close" className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white transition hover:bg-white/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-white">
        <X className="size-5" />
      </button>

      {count > 1 && (
        <>
          <button type="button" onClick={() => onIndex((index - 1 + count) % count)} aria-label="Previous photo" className={cn(navButton, 'left-4')}>
            <ChevronLeft className="size-6" />
          </button>
          <button type="button" onClick={() => onIndex((index + 1) % count)} aria-label="Next photo" className={cn(navButton, 'right-4')}>
            <ChevronRight className="size-6" />
          </button>
          <span className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white">
            {index + 1} / {count}
          </span>
        </>
      )}
    </div>,
    document.body
  );
}
