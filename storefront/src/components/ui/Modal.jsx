import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import useBodyLock from '@/hooks/useBodyLock';
import { cn } from '@/lib/utils';

/**
 * Dialog on the native <dialog> element: focus stays inside, Esc closes it, and the page behind cannot scroll.
 * Render it only while it should be open (`{editing && <Modal onClose={...}>}`).
 */
export default function Modal({ title, description, onClose, footer, size = 'md', dismissible = true, children }) {
  const ref = useRef(null);
  const titleId = useId();
  useBodyLock(true);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  const close = () => dismissible && onClose();

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={cn('ac-modal', size === 'lg' && 'ac-modal--lg')}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => event.target === ref.current && close()}
    >
      <div className="flex max-h-[calc(100dvh-2rem)] flex-col">
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg">
              {title}
            </h2>
            {description && <p className="mt-1 text-sm text-ink-soft">{description}</p>}
          </div>
          {dismissible && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="-mr-1.5 grid size-8 shrink-0 place-items-center rounded-control text-ink-faint transition-colors hover:bg-sunken hover:text-ink"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3.5">{footer}</div>}
      </div>
    </dialog>
  );
}
