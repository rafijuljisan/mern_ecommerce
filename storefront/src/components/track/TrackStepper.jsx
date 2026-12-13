import { Check } from 'lucide-react';
import { TRACK_STEPS } from '@/config/tracking';
import { cn } from '@/lib/utils';

/** Placed → Processing → Shipped → Delivered. `current` is the index of the step the order has reached. */
export default function TrackStepper({ current }) {
  const last = TRACK_STEPS.length - 1;
  // The line runs from the middle of the first step to the middle of the last one.
  const edge = 50 / TRACK_STEPS.length;

  return (
    <div className="relative">
      <div
        className="absolute top-3 h-0.5 -translate-y-1/2 rounded-full bg-line"
        style={{ left: `${edge}%`, right: `${edge}%` }}
        aria-hidden="true"
      >
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-500"
          style={{ width: `${(current / last) * 100}%` }}
        />
      </div>

      <ol
        aria-label="Order progress"
        className="relative grid"
        style={{ gridTemplateColumns: `repeat(${TRACK_STEPS.length}, minmax(0, 1fr))` }}
      >
        {TRACK_STEPS.map((label, index) => {
          const done = index <= current;

          return (
            <li key={label} aria-current={index === current ? 'step' : undefined} className="flex flex-col items-center gap-2">
              <span
                className={cn(
                  'flex size-6 items-center justify-center rounded-full transition-colors duration-300',
                  done ? 'bg-accent text-on-accent' : 'bg-sunken ring-1 ring-inset ring-line-strong'
                )}
              >
                {done && <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />}
              </span>
              <span className={cn('text-center text-[11px] font-semibold', done ? 'text-ink' : 'text-ink-faint')}>{label}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}