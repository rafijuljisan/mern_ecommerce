import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import SearchBox from '@/components/search/SearchBox';
import useBodyLock from '@/hooks/useBodyLock';

/** Full-screen search for phones. Rendered in a portal so the header's slide-away transform can't affect it. */
export default function SearchSheet({ onClose }) {
  useBodyLock(true);

  useEffect(() => {
    const onKey = (event) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-[60] overflow-y-auto bg-bg md:hidden" role="dialog" aria-modal="true" aria-label="Search">
      <div className="flex items-start gap-2 p-3">
        <div className="min-w-0 flex-1">
          <SearchBox variant="sheet" autoFocus onDone={onClose} />
        </div>
        <button
          type="button"
          onClick={onClose}
          className="h-12 shrink-0 rounded-control px-3 text-sm font-semibold text-ink-soft transition hover:text-ink"
        >
          Cancel
        </button>
      </div>
    </div>,
    document.body
  );
}