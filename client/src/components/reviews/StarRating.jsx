import { useState } from 'react';
import { Star } from 'lucide-react';
import { RATING_LABELS } from '@/config/reviews';
import { cn } from '@/lib/utils';

const SIZES = { xs: 'size-3', sm: 'size-3.5', md: 'size-4', lg: 'size-5', xl: 'size-7' };
const STARS = [1, 2, 3, 4, 5];

/** Read-only stars. `value` may be fractional (an average): the last star is filled partially. */
export function StarRating({ value = 0, size = 'md', label, className }) {
  const percent = (Math.max(0, Math.min(5, Number(value) || 0)) / 5) * 100;
  const icon = SIZES[size];

  const row = (
    <>
      {STARS.map((star) => (
        <Star key={star} className={cn(icon, 'shrink-0 fill-current')} aria-hidden="true" />
      ))}
    </>
  );

  return (
    <span role="img" aria-label={label ?? `${value} out of 5 stars`} className={cn('relative inline-flex w-max', className)}>
      <span className="flex text-slate-200">{row}</span>
      <span className="absolute inset-y-0 left-0 flex overflow-hidden text-amber-400" style={{ width: `${percent}%` }}>
        {row}
      </span>
    </span>
  );
}

/** Clickable 1-5 star picker (a radio group: arrow keys work, hover previews). */
export function StarInput({ value = 0, onChange, error, id, disabled = false }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;

  const onKeyDown = (event) => {
    if (disabled) return;
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
    if (!step) return;

    event.preventDefault();
    const next = Math.min(5, Math.max(1, (value || 0) + step));
    onChange(next);
    document.getElementById(`${id}-star-${next}`)?.focus();
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div
        id={id}
        role="radiogroup"
        aria-label="Rating"
        aria-invalid={Boolean(error)}
        onKeyDown={onKeyDown}
        onMouseLeave={() => setHover(0)}
        className="flex gap-0.5"
      >
        {STARS.map((star) => (
          <button
            key={star}
            id={`${id}-star-${star}`}
            type="button"
            role="radio"
            aria-checked={value === star}
            aria-label={`${star} star${star === 1 ? '' : 's'}`}
            tabIndex={value === star || (!value && star === 1) ? 0 : -1}
            disabled={disabled}
            onMouseEnter={() => setHover(star)}
            onClick={() => onChange(star)}
            className="rounded p-0.5 transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Star
              className={cn(
                'size-7 transition-colors',
                star <= shown ? 'fill-amber-400 text-amber-400' : error ? 'fill-red-50 text-red-300' : 'fill-slate-100 text-slate-300'
              )}
              aria-hidden="true"
            />
          </button>
        ))}
      </div>

      <span className={cn('min-w-20 text-sm font-semibold', shown ? 'text-slate-700' : 'text-slate-400')}>
        {shown ? RATING_LABELS[shown] : 'Not rated'}
      </span>
    </div>
  );
}
