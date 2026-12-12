import { statusStyle } from '@/lib/status';
import { cn } from '@/lib/utils';

const SIZES = {
  sm: 'h-5 gap-1.5 px-1.5 text-[11px]',
  md: 'h-6 gap-1.5 px-2 text-xs',
};

/**
 * Status badge.
 * - `variant="soft"`  tinted background, coloured text (default)
 * - `variant="solid"` filled with the accent colour, white text, for emphasis
 * - `pulse`           softly pings the dot, for states that need attention (pending, processing…)
 */
export default function StatusPill({ label, color, size = 'md', variant = 'soft', dot = true, pulse = false, className }) {
  const style = statusStyle(color);
  const solid = variant === 'solid';
  const dotColor = solid ? 'bg-white' : style.bar;

  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 select-none items-center whitespace-nowrap rounded-md font-semibold leading-none tracking-[0.01em] ring-1 ring-inset',
        'transition-shadow duration-200 hover:shadow-sm motion-reduce:transition-none',
        // Gloss: a faint light edge across the top, clipped to the pill's own radius.
        'before:pointer-events-none before:absolute before:inset-0 before:rounded-[inherit] before:bg-gradient-to-b before:to-transparent',
        solid ? cn(style.bar, 'text-white ring-black/10 before:from-white/20') : cn(style.pill, 'before:from-white/70'),
        SIZES[size] ?? SIZES.md,
        className
      )}
    >
      {dot && (
        <span className="relative flex size-1.5 shrink-0" aria-hidden="true">
          {pulse && (
            <span
              className={cn('absolute inline-flex size-full rounded-full opacity-60 motion-safe:animate-ping', dotColor)}
            />
          )}
          <span className={cn('relative inline-flex size-full rounded-full', dotColor)} />
        </span>
      )}
      <span className="relative">{label}</span>
    </span>
  );
}