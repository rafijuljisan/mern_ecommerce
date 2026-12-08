import { CheckCircle2, Clock, Loader, Package } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { TONES } from '@/config/quickAccess';
import { formatMoney, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

export default function OrderCounters({ orders }) {
  const counters = [
    { label: 'Total orders', value: orders.total, icon: Package, tone: 'primary' },
    {
      label: 'Pending',
      value: orders.pending,
      icon: Clock,
      tone: 'amber',
      note: orders.pendingValue === null ? null : formatMoney(orders.pendingValue),
    },
    { label: 'Processing', value: orders.processing, icon: Loader, tone: 'blue' },
    { label: 'Delivered', value: orders.delivered, icon: CheckCircle2, tone: 'emerald' },
  ];

  return (
    <section className="grid grid-cols-2 gap-4 lg:grid-cols-4" aria-label="Order counters">
      {counters.map(({ label, value, icon: Icon, tone, note }) => (
        <Card key={label} className="flex items-center gap-4 p-5">
          <span className={cn('flex size-11 shrink-0 items-center justify-center rounded-xl', TONES[tone])}>
            <Icon className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-500">{label}</p>
            <p className="text-xl font-extrabold text-slate-900">{formatNumber(value)}</p>
            {note && <p className="mt-0.5 text-[11px] font-bold text-amber-600">{note}</p>}
          </div>
        </Card>
      ))}
    </section>
  );
}