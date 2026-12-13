import { useEffect } from 'react';
import { X } from 'lucide-react';
import useBodyLock from '@/hooks/useBodyLock';
import { cn } from '@/lib/utils';

/** Bottom sheet that holds the filters on phones. */
export default function FilterDrawer({ open, onClose, total, children }) {
  useBodyLock(open);

  useEffect(() => {
    if (!open) return undefined;

    const onKey = (event) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <div className={cn('fixed inset-0 z-[58] lg:hidden', !open && 'pointer-events-none')} inert={!open}>
      <div
        className={cn('absolute inset-0 bg-black/55 backdrop-blur-[2px] transition-opacity duration-300', open ? 'opacity-100' : 'opacity-0')}
        onClick={onClose}
        aria-hidden="true"
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-label="Filters"
        className={cn(
          'absolute inset-x-0 bottom-0 flex max-h-[88dvh] flex-col rounded-t-[1.5rem] bg-[var(--sf-pop)] shadow-pop transition-transform duration-300 ease-out',
          open ? 'translate-y-0' : 'translate-y-full'
        )}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-lg">Filters</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close filters"
            className="-mr-2 inline-flex size-10 items-center justify-center rounded-control text-ink-soft transition hover:bg-sunken hover:text-ink"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>

        <div className="shrink-0 border-t border-line p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button type="button" onClick={onClose} className="sf-btn sf-btn--primary sf-btn--block">
            {typeof total === 'number' ? `Show ${total} ${total === 1 ? 'product' : 'products'}` : 'Show results'}
          </button>
        </div>
      </section>
    </div>
  );
}