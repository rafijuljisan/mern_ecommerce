import { Card } from '@/components/ui/Card';
import { cn } from '@/lib/utils';

/** One loading block with a soft light sweep (static when the person prefers reduced motion). */
export default function Skeleton({ className, delay = 0 }) {
  return (
    <div
      aria-hidden="true"
      style={delay ? { animationDelay: `${delay}ms` } : undefined}
      className={cn(
        'rounded-md bg-slate-100 bg-[linear-gradient(90deg,#eef1f5_0%,#f8fafc_50%,#eef1f5_100%)] bg-[length:200%_100%]',
        'motion-safe:animate-shimmer',
        className
      )}
    />
  );
}

/** Announces "Loading…" once to screen readers; everything inside is decorative. */
function Region({ label = 'Loading…', className, children }) {
  return (
    <div role="status" aria-busy="true" aria-live="polite" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

const STEP = 70; // ms between neighbouring blocks, so the sweep ripples instead of flashing together

/* ------------------------------------------------------------------ text & avatar ------------------------------------------------------------------ */

const LINE_WIDTHS = ['92%', '78%', '86%', '64%', '81%'];

export function SkeletonText({ lines = 3, className, startDelay = 0 }) {
  return (
    <div className={cn('space-y-2', className)} aria-hidden="true">
      {Array.from({ length: lines }, (_, index) => {
        const last = index === lines - 1 && lines > 1;
        return (
          <Skeleton
            key={index}
            delay={startDelay + index * STEP}
            className="h-3"
            // Last line is shorter, like a real paragraph.
            style={undefined}
            {...{ className: cn('h-3', last && 'w-3/5') }}
          />
        );
      }).map((node, index, all) =>
        // Width for non-last lines is inline so it varies without extra classes.
        index === all.length - 1 && lines > 1 ? (
          node
        ) : (
          <div key={index} style={{ width: LINE_WIDTHS[index % LINE_WIDTHS.length] }}>
            {node}
          </div>
        )
      )}
    </div>
  );
}

const AVATAR_SIZES = { sm: 'size-7', md: 'size-9', lg: 'size-12' };

export function SkeletonAvatar({ size = 'md', className, delay = 0 }) {
  return <Skeleton delay={delay} className={cn('shrink-0 rounded-full', AVATAR_SIZES[size], className)} />;
}

/* ------------------------------------------------------------------ list ------------------------------------------------------------------ */

export function SkeletonList({ rows = 5, avatar = true, className, label }) {
  return (
    <Region label={label} className={cn('divide-y divide-slate-100', className)}>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-3 py-3">
          {avatar && <SkeletonAvatar delay={index * STEP} />}
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton delay={index * STEP} className="h-3 w-2/5" />
            <Skeleton delay={index * STEP + 40} className="h-2.5 w-3/5" />
          </div>
          <Skeleton delay={index * STEP + 80} className="h-5 w-14 shrink-0" />
        </div>
      ))}
    </Region>
  );
}

/* ------------------------------------------------------------------ stat tile ------------------------------------------------------------------ */

const SPARK_HEIGHTS = ['40%', '65%', '50%', '80%', '60%', '90%', '70%'];

export function SkeletonStat({ className, delay = 0, label }) {
  return (
    <Card className={cn('p-4', className)}>
      <Region label={label}>
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-3">
            <Skeleton delay={delay} className="h-2.5 w-24" />
            <Skeleton delay={delay + STEP} className="h-7 w-32" />
            <Skeleton delay={delay + STEP * 2} className="h-2.5 w-20" />
          </div>

          <div className="flex h-12 items-end gap-1" aria-hidden="true">
            {SPARK_HEIGHTS.map((height, index) => (
              <div key={index} className="w-1.5" style={{ height }}>
                <Skeleton delay={delay + index * 50} className="h-full w-full rounded-sm" />
              </div>
            ))}
          </div>
        </div>
      </Region>
    </Card>
  );
}

/* ------------------------------------------------------------------ chart ------------------------------------------------------------------ */

const CHART_HEIGHTS = [45, 70, 55, 85, 60, 95, 50, 75, 65, 90, 58, 80];

export function SkeletonChart({ height = 220, className, label }) {
  return (
    <Region label={label} className={className}>
      <div className="flex items-end gap-2" style={{ height }} aria-hidden="true">
        {CHART_HEIGHTS.map((percent, index) => (
          <div key={index} className="flex h-full flex-1 items-end">
            <div className="w-full" style={{ height: `${percent}%` }}>
              <Skeleton delay={index * 55} className="h-full w-full rounded-b-none rounded-t-sm" />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3 flex justify-between gap-2" aria-hidden="true">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} delay={index * 40} className="h-2 w-8" />
        ))}
      </div>
    </Region>
  );
}

/* ------------------------------------------------------------------ table ------------------------------------------------------------------ */

const CELL_WIDTHS = ['70%', '55%', '85%', '45%', '65%', '75%'];

export function SkeletonTable({ rows = 6, columns = 5, leading = true, className, label }) {
  const template = { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` };

  return (
    <Region label={label} className={cn('overflow-hidden rounded-lg border border-slate-200/80 bg-white', className)}>
      <div className="grid gap-4 border-b border-slate-200/80 bg-slate-50 px-4 py-3" style={template} aria-hidden="true">
        {Array.from({ length: columns }, (_, column) => (
          <Skeleton key={column} delay={column * 40} className="h-2.5 w-3/5 bg-slate-200/70" />
        ))}
      </div>

      <div className="divide-y divide-slate-100" aria-hidden="true">
        {Array.from({ length: rows }, (_, row) => (
          <div key={row} className="grid items-center gap-4 px-4 py-3.5" style={template}>
            {Array.from({ length: columns }, (_, column) => {
              const delay = row * STEP + column * 25;

              if (leading && column === 0) {
                return (
                  <div key={column} className="flex items-center gap-3">
                    <SkeletonAvatar size="sm" delay={delay} />
                    <Skeleton delay={delay} className="h-3 flex-1" />
                  </div>
                );
              }

              return (
                <div key={column} style={{ width: CELL_WIDTHS[(row + column) % CELL_WIDTHS.length] }}>
                  <Skeleton delay={delay} className="h-3" />
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </Region>
  );
}

/* ------------------------------------------------------------------ card ------------------------------------------------------------------ */

export function SkeletonCard({ lines = 3, className, label }) {
  return (
    <Card className={cn('p-5', className)}>
      <Region label={label}>
        <div className="mb-4 flex items-center gap-2.5">
          <Skeleton className="h-7 w-0.5 rounded-full" />
          <div className="space-y-2">
            <Skeleton delay={STEP} className="h-3 w-32" />
            <Skeleton delay={STEP * 2} className="h-2.5 w-20" />
          </div>
        </div>
        <SkeletonText lines={lines} startDelay={STEP * 3} />
      </Region>
    </Card>
  );
}