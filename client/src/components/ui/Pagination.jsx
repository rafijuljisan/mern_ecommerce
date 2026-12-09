import { ChevronLeft, ChevronRight } from 'lucide-react';
import { PAGE_SIZES } from '@/config/orders';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

/** 1 … 4 5 [6] 7 8 … 20 */
function pageList(page, totalPages) {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);

  const pages = new Set([1, totalPages, page - 1, page, page + 1]);
  if (page <= 3) [2, 3, 4].forEach((p) => pages.add(p));
  if (page >= totalPages - 2) [totalPages - 3, totalPages - 2, totalPages - 1].forEach((p) => pages.add(p));

  const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
  const result = [];

  sorted.forEach((p, index) => {
    if (index > 0 && p - sorted[index - 1] > 1) result.push('gap');
    result.push(p);
  });

  return result;
}

const buttonClass =
  'inline-flex size-8 items-center justify-center rounded-lg text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-40';

export default function Pagination({ page, totalPages, total, limit, onPage, onLimit }) {
  if (!total) return null;

  const from = (page - 1) * limit + 1;
  const to = Math.min(total, page * limit);

  return (
    <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
        <span>
          Showing <b className="font-semibold text-slate-700">{formatNumber(from)}</b>–
          <b className="font-semibold text-slate-700">{formatNumber(to)}</b> of{' '}
          <b className="font-semibold text-slate-700">{formatNumber(total)}</b>
        </span>

        {onLimit && (
          <label className="flex items-center gap-1.5">
            Per page
            <select
              value={limit}
              onChange={(event) => onLimit(Number(event.target.value))}
              className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-700 focus:border-primary-500 focus:outline-none"
            >
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {totalPages > 1 && (
        <nav className="flex items-center gap-1" aria-label="Pagination">
          <button
            type="button"
            className={cn(buttonClass, 'text-slate-600 hover:bg-slate-100')}
            disabled={page <= 1}
            onClick={() => onPage(page - 1)}
            aria-label="Previous page"
          >
            <ChevronLeft className="size-4" />
          </button>

          {pageList(page, totalPages).map((item, index) =>
            item === 'gap' ? (
              <span key={`gap-${index}`} className="px-1 text-slate-400" aria-hidden="true">
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                onClick={() => onPage(item)}
                aria-current={item === page ? 'page' : undefined}
                className={cn(buttonClass, item === page ? 'bg-primary-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100')}
              >
                {item}
              </button>
            )
          )}

          <button
            type="button"
            className={cn(buttonClass, 'text-slate-600 hover:bg-slate-100')}
            disabled={page >= totalPages}
            onClick={() => onPage(page + 1)}
            aria-label="Next page"
          >
            <ChevronRight className="size-4" />
          </button>
        </nav>
      )}
    </div>
  );
}