import { Banknote, Receipt, ShoppingBag, UserPlus } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { TONES } from '@/config/quickAccess';
import { formatMoney, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { ChangeBadge } from './parts';

const CARDS = [
  { key: 'revenue', label: 'Revenue', icon: Banknote, tone: 'blue', format: formatMoney },
  { key: 'orders', label: 'Orders', icon: ShoppingBag, tone: 'purple', format: formatNumber },
  { key: 'avgOrder', label: 'Avg. order value', icon: Receipt, tone: 'emerald', format: formatMoney },
  { key: 'newCustomers', label: 'New customers', icon: UserPlus, tone: 'pink', format: formatNumber },
];

export default function KpiCards({ kpis }) {
  return (
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Key figures">
      {CARDS.map(({ key, label, icon: Icon, tone, format }) => {
        const kpi = kpis[key];

        return (
          <Card key={key} className="p-5">
            <div className="flex items-center gap-2.5">
              <span className={cn('flex size-9 items-center justify-center rounded-lg', TONES[tone])}>
                <Icon className="size-[18px]" aria-hidden="true" />
              </span>
              <p className="text-xs font-semibold text-slate-500">{label}</p>
            </div>

            <p className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900">{format(kpi.value)}</p>

            <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-500">
              <ChangeBadge value={kpi.change} />
              <span>vs {format(kpi.prev)} before</span>
            </div>
          </Card>
        );
      })}
    </section>
  );
}