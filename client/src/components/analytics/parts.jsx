import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

/** "▲ 12.5%" pill: green up, red down, grey when nothing changed. */
export function ChangeBadge({ value }) {
  if (value === null || value === undefined) return null;

  const up = value > 0;
  const down = value < 0;
  const Icon = up ? ArrowUpRight : down ? ArrowDownRight : Minus;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold',
        up && 'bg-emerald-50 text-emerald-700',
        down && 'bg-red-50 text-red-700',
        !up && !down && 'bg-slate-100 text-slate-500'
      )}
    >
      <Icon className="size-3" aria-hidden="true" />
      {Math.abs(value)}%
    </span>
  );
}

/** Small tab-like toggle. options: [{ id, label, hint? }] */
export function Segmented({ options, value, onChange, label, size = 'md' }) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex gap-1 rounded-lg bg-slate-100 p-1">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          role="tab"
          aria-selected={value === option.id}
          title={option.hint}
          onClick={() => onChange(option.id)}
          className={cn(
            'rounded-md font-semibold transition',
            size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-xs sm:text-sm',
            value === option.id ? 'bg-white text-primary-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** Horizontal bars. items: [{ key, label, value, meta?, prefix? }] */
export function BarList({ items, format = formatNumber, colorFor, emptyText = 'No data for this period' }) {
  if (!items.length) return <p className="py-8 text-center text-xs text-slate-400">{emptyText}</p>;

  const max = Math.max(...items.map((item) => item.value), 0);

  return (
    <ul className="space-y-3.5">
      {items.map((item) => (
        <li key={item.key}>
          <div className="mb-1 flex items-center justify-between gap-3 text-xs">
            <span className="flex min-w-0 items-center gap-1.5 font-medium text-slate-700">
              {item.prefix && <span aria-hidden="true">{item.prefix}</span>}
              <span className="truncate">{item.label}</span>
              {item.meta && (
                <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-500">
                  {item.meta}
                </span>
              )}
            </span>
            <span className="shrink-0 font-semibold text-slate-900">{format(item.value)}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${max ? (item.value / max) * 100 : 0}%`, background: colorFor?.(item) ?? 'var(--color-primary-500)' }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Recharts tooltip. format(value, dataKey) returns the text for each series. */
export function ChartTooltip({ active, payload, label, format }) {
  if (!active || !payload?.length) return null;

  return (
    <div className="rounded-lg bg-slate-900 px-3 py-2 text-xs text-white shadow-lg">
      <p className="font-semibold">{label}</p>
      {payload.map((entry) => (
        <p key={entry.dataKey} className="mt-0.5 text-slate-300">
          {entry.name ? `${entry.name}: ` : ''}
          {format ? format(entry.value, entry.dataKey) : entry.value}
        </p>
      ))}
    </div>
  );
}

/** A card with a title row and a padded body. */
export function Section({ title, subtitle, action, className, children }) {
  return (
    <Card className={cn('flex flex-col', className)}>
      <CardHeader title={title} subtitle={subtitle} action={action} />
      <div className="flex-1 p-5 pt-4">{children}</div>
    </Card>
  );
}