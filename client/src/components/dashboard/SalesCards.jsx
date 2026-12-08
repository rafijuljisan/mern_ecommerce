import { Banknote, CalendarClock, CalendarDays, History, TrendingUp } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { TONES } from '@/config/quickAccess';
import { formatMoney, methodLabel } from '@/lib/format';
import { cn } from '@/lib/utils';

function StatCard({ label, value, icon: Icon, tone, methods, emptyText }) {
  return (
    <Card className="flex flex-col p-5">
      <div className="flex items-center gap-2.5">
        <span className={cn('flex size-9 items-center justify-center rounded-lg', TONES[tone])}>
          <Icon className="size-[18px]" aria-hidden="true" />
        </span>
        <p className="text-xs font-semibold text-slate-500">{label}</p>
      </div>

      <p className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900">{formatMoney(value)}</p>

      {methods && (
        <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
          {methods.length === 0 ? (
            <span className="text-slate-400">{emptyText}</span>
          ) : (
            methods.map(({ method, total }) => (
              <span key={method}>
                {methodLabel(method)} <b className="font-semibold text-slate-800">{formatMoney(total)}</b>
              </span>
            ))
          )}
        </div>
      )}
    </Card>
  );
}

export default function SalesCards({ sales }) {
  return (
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5" aria-label="Sales summary">
      <StatCard
        label="Today's sales"
        value={sales.today}
        icon={Banknote}
        tone="blue"
        methods={sales.todayByMethod}
        emptyText="No orders yet today"
      />
      <StatCard
        label="Yesterday's sales"
        value={sales.yesterday}
        icon={History}
        tone="emerald"
        methods={sales.yesterdayByMethod}
        emptyText="No orders yesterday"
      />
      <StatCard label="This month" value={sales.month} icon={CalendarDays} tone="purple" />
      <StatCard label="Last month" value={sales.lastMonth} icon={CalendarClock} tone="teal" />
      <StatCard label="All-time sales" value={sales.allTime} icon={TrendingUp} tone="pink" />
    </section>
  );
}