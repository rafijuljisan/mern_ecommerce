import { Card, CardHeader } from '@/components/ui/Card';
import { statusStyle } from '@/lib/status';
import { cn } from '@/lib/utils';

export default function StatusReport({ breakdown, total }) {
  return (
    <Card className="h-full pb-6">
      <CardHeader title="Order status report" subtitle="Share of all orders per status" />

      <div className="mt-5 grid gap-x-10 gap-y-4 px-5 sm:grid-cols-2">
        {breakdown.map(({ key, label, color, count }) => {
          const percent = total > 0 ? (count / total) * 100 : 0;

          return (
            <div key={key}>
              <div className="mb-1.5 flex justify-between text-xs font-semibold text-slate-700">
                <span>
                  {label} ({count})
                </span>
                <span>{Math.round(percent)}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div className={cn('h-2 rounded-full transition-all', statusStyle(color).bar)} style={{ width: `${percent}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}