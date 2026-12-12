import { CalendarDays, History, Landmark, Wallet } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { AnimatedNumber, Sparkline, TrendBadge, useReveal } from '@/components/dashboard/dashboard-ui';
import { formatMoney, methodLabel } from '@/lib/format';
import { cn } from '@/lib/utils';

const MIX_COLORS = ['bg-primary-600', 'bg-sky-500', 'bg-emerald-500', 'bg-amber-500', 'bg-violet-500', 'bg-rose-500', 'bg-slate-400'];

function IconTile({ icon: Icon }) {
  return (
    <span
      className="flex size-8 items-center justify-center rounded-md bg-primary-50 text-primary-600 ring-1 ring-inset ring-primary-100"
      aria-hidden="true"
    >
      <Icon className="size-4" />
    </span>
  );
}

function Label({ children }) {
  return <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{children}</p>;
}

function TodayHero({ sales, spark }) {
  return (
    <div className="relative overflow-hidden rounded-lg bg-gradient-to-br from-primary-800 via-primary-700 to-primary-500 p-4 text-white shadow-md shadow-primary-700/25 ring-1 ring-inset ring-white/10 sm:col-span-2 lg:col-span-1">
      <div className="pointer-events-none absolute -right-10 -top-12 size-40 rounded-full bg-white/10 blur-2xl" aria-hidden="true" />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:radial-gradient(#fff_1px,transparent_1px)] [background-size:14px_14px]"
        aria-hidden="true"
      />

      <div className="relative flex items-start justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-white/70">Today’s sales</p>
        <TrendBadge tone="dark" current={sales.today} previous={sales.yesterday} />
      </div>

      <p className="relative mt-3 text-3xl font-semibold tracking-tight">
        <AnimatedNumber value={sales.today} format={formatMoney} decimals={2} />
      </p>
      <p className="relative mt-1 text-xs text-white/70">vs {formatMoney(sales.yesterday)} yesterday</p>

      {spark && <Sparkline data={spark} className="relative mt-3 h-10 w-full text-white" />}
    </div>
  );
}

function MonthTile({ sales }) {
  const ratio = sales.lastMonth > 0 ? (sales.month / sales.lastMonth) * 100 : null;
  const shown = useReveal(String(sales.month));
  const ahead = ratio != null && ratio >= 100;

  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-2">
        <Label>This month</Label>
        <IconTile icon={CalendarDays} />
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">
        <AnimatedNumber value={sales.month} format={formatMoney} decimals={2} />
      </p>

      <div className="mt-3">
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
          <div
            className={cn(
              'h-full rounded-full bg-gradient-to-r transition-[width] duration-1000 ease-out motion-reduce:transition-none',
              ahead ? 'from-emerald-600 to-emerald-400' : 'from-primary-700 via-primary-600 to-primary-500'
            )}
            style={{ width: shown ? `${Math.min(100, ratio ?? 0)}%` : '0%' }}
          />
        </div>
        <p className="mt-1.5 text-xs text-slate-500">
          {ratio == null ? (
            'No sales last month to compare'
          ) : ahead ? (
            <span className="font-medium text-emerald-600">Ahead of last month by {formatMoney(sales.month - sales.lastMonth)}</span>
          ) : (
            `${Math.round(ratio)}% of last month’s total`
          )}
        </p>
      </div>
    </Card>
  );
}

function SimpleTile({ label, icon, value, note }) {
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-2">
        <Label>{label}</Label>
        <IconTile icon={icon} />
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">
        <AnimatedNumber value={value} format={formatMoney} decimals={2} />
      </p>
      <p className="mt-3 text-xs text-slate-500">{note}</p>
    </Card>
  );
}

function MixRow({ title, rows }) {
  const shown = useReveal(rows.map((row) => row.total).join(','));
  const total = rows.reduce((sum, row) => sum + row.total, 0);

  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-xs font-semibold text-slate-700">{title}</p>
        <p className="text-xs tabular-nums text-slate-500">{formatMoney(total)}</p>
      </div>

      {total <= 0 ? (
        <p className="mt-2 rounded-md border border-dashed border-slate-200 px-3 py-2 text-xs text-slate-400">No sales yet.</p>
      ) : (
        <>
          <div className="mt-2 flex h-2.5 gap-px overflow-hidden rounded-full bg-slate-100">
            {rows.map((row, index) => (
              <div
                key={row.method}
                title={`${methodLabel(row.method)}: ${formatMoney(row.total)}`}
                className={cn(
                  'h-full transition-[width] duration-1000 ease-out motion-reduce:transition-none',
                  MIX_COLORS[index % MIX_COLORS.length]
                )}
                style={{ width: shown ? `${(row.total / total) * 100}%` : '0%', transitionDelay: `${index * 80}ms` }}
              />
            ))}
          </div>

          <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1">
            {rows.map((row, index) => (
              <li key={row.method} className="flex items-center gap-1.5 text-xs text-slate-600">
                <span className={cn('size-2 rounded-sm', MIX_COLORS[index % MIX_COLORS.length])} aria-hidden="true" />
                <span className="font-medium">{methodLabel(row.method)}</span>
                <span className="tabular-nums text-slate-400">{Math.round((row.total / total) * 100)}%</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

export default function SalesCards({ sales, weekly }) {
  const spark = weekly?.sales && weekly.sales.length > 1 ? weekly.sales : null;

  return (
    <section aria-label="Sales" className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <TodayHero sales={sales} spark={spark} />
        <MonthTile sales={sales} />
        <SimpleTile label="Last month" icon={History} value={sales.lastMonth} note="Full month total" />
        <SimpleTile label="All time" icon={Landmark} value={sales.allTime} note="Excludes cancelled and returned" />
      </div>

      <Card className="grid gap-5 p-4 md:grid-cols-2 md:gap-0 md:divide-x md:divide-slate-200">
        <div className="md:pr-5">
          <MixRow title="Payment mix · today" rows={sales.todayByMethod ?? []} />
        </div>
        <div className="md:pl-5">
          <MixRow title="Payment mix · yesterday" rows={sales.yesterdayByMethod ?? []} />
        </div>
      </Card>
    </section>
  );
}

// Kept so a sibling import of the icon tile keeps working if you reuse it elsewhere.
export { Wallet };