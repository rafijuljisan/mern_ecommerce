import { Package } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { useReveal } from '@/components/dashboard/dashboard-ui';
import { EmptyState } from '@/components/ui/TableParts';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

export default function BestSellers({ items = [] }) {
  const shown = useReveal(items.map((item) => item.quantity).join(','));
  const max = Math.max(1, ...items.map((item) => item.quantity));

  return (
    <Card className="h-full">
      <CardHeader title="Best sellers" subtitle="Top products by units sold" />

      {items.length === 0 ? (
        <EmptyState icon={Package} title="No sales yet" text="Your top products will show up here once orders come in." />
      ) : (
        <ol className="space-y-4 px-5 pb-5 pt-4">
          {items.map((item, index) => (
            <li key={item.name} className="flex items-start gap-3">
              <span
                className={cn(
                  'flex size-7 shrink-0 items-center justify-center rounded-md text-xs font-bold tabular-nums',
                  index === 0
                    ? 'bg-gradient-to-br from-primary-700 to-primary-500 text-white shadow-sm shadow-primary-600/30'
                    : 'border border-slate-200 bg-slate-50 text-slate-500'
                )}
              >
                {index + 1}
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="truncate text-sm font-medium text-slate-800" title={item.name}>
                    {item.name}
                  </p>
                  <p className="shrink-0 text-sm font-semibold tabular-nums text-slate-900">
                    {formatNumber(item.quantity)} <span className="text-xs font-medium text-slate-400">sold</span>
                  </p>
                </div>

                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={cn(
                      'h-full rounded-full transition-[width] duration-1000 ease-out motion-reduce:transition-none',
                      index === 0
                        ? 'bg-gradient-to-r from-primary-700 via-primary-600 to-primary-500'
                        : 'bg-gradient-to-r from-primary-300 to-primary-400'
                    )}
                    style={{ width: shown ? `${(item.quantity / max) * 100}%` : '0%', transitionDelay: `${index * 90}ms` }}
                  />
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}