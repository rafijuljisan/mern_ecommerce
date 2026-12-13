import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

/** 1 … 4 5 6 … 20 */
function windowOf(page, total) {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);

  const pages = new Set([1, total, page - 1, page, page + 1]);
  if (page <= 3) [2, 3, 4].forEach((value) => pages.add(value));
  if (page >= total - 2) [total - 1, total - 2, total - 3].forEach((value) => pages.add(value));

  const sorted = [...pages].filter((value) => value >= 1 && value <= total).sort((a, b) => a - b);
  return sorted.flatMap((value, index) => (index > 0 && value - sorted[index - 1] > 1 ? ['gap', value] : [value]));
}

const cell =
  'inline-flex h-10 min-w-10 items-center justify-center rounded-control border px-3 text-sm font-semibold transition-colors';

export default function Pagination({ page, totalPages, onChange }) {
  if (totalPages <= 1) return null;

  return (
    <nav aria-label="Pagination" className="mt-10 flex flex-wrap items-center justify-center gap-1.5">
      <button
        type="button"
        onClick={() => onChange(page - 1)}
        disabled={page <= 1}
        aria-label="Previous page"
        className={cn(cell, 'border-line-strong bg-surface text-ink-soft hover:text-ink disabled:pointer-events-none disabled:opacity-40')}
      >
        <ChevronLeft className="size-4" aria-hidden="true" />
      </button>

      {windowOf(page, totalPages).map((item, index) =>
        item === 'gap' ? (
          <span key={`gap-${index}`} className="px-1 text-ink-faint" aria-hidden="true">
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            onClick={() => onChange(item)}
            aria-label={`Page ${item}`}
            aria-current={item === page ? 'page' : undefined}
            className={cn(
              cell,
              item === page
                ? 'border-accent bg-accent text-on-accent shadow-card'
                : 'border-line-strong bg-surface text-ink-soft hover:border-accent hover:text-accent-ink'
            )}
          >
            {item}
          </button>
        )
      )}

      <button
        type="button"
        onClick={() => onChange(page + 1)}
        disabled={page >= totalPages}
        aria-label="Next page"
        className={cn(cell, 'border-line-strong bg-surface text-ink-soft hover:text-ink disabled:pointer-events-none disabled:opacity-40')}
      >
        <ChevronRight className="size-4" aria-hidden="true" />
      </button>
    </nav>
  );
}