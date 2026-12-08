import { useState } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, CardHeader } from '@/components/ui/Card';
import { formatCompact, formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';

function ChartTooltip({ active, payload, label, view }) {
  if (!active || !payload?.length) return null;

  const value = payload[0].value;

  return (
    <div className="rounded-lg bg-slate-900 px-3 py-2 text-xs text-white shadow-lg">
      <p className="font-semibold">{label}</p>
      <p className="mt-0.5 text-slate-300">{view === 'sales' ? formatMoney(value) : `${value} order(s)`}</p>
    </div>
  );
}

function ViewToggle({ view, onChange }) {
  const options = [
    { key: 'sales', label: 'Sales' },
    { key: 'orders', label: 'Orders' },
  ];

  return (
    <div className="flex gap-1 rounded-lg bg-slate-100 p-1" role="tablist" aria-label="Chart series">
      {options.map(({ key, label }) => (
        <button
          key={key}
          type="button"
          role="tab"
          aria-selected={view === key}
          onClick={() => onChange(key)}
          className={cn(
            'rounded-md px-3 py-1 text-xs font-semibold transition',
            view === key ? 'bg-white text-primary-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export default function WeeklyChart({ weekly }) {
  const hasSales = Boolean(weekly.sales);
  const hasOrders = Boolean(weekly.orders);

  const [view, setView] = useState(hasSales ? 'sales' : 'orders');

  const data = weekly.labels.map((label, index) => ({
    label,
    sales: weekly.sales?.[index] ?? 0,
    orders: weekly.orders?.[index] ?? 0,
  }));

  return (
    <Card className="h-full pb-5">
      <CardHeader
        title={view === 'sales' ? 'Weekly sales' : 'Weekly orders'}
        subtitle="Saturday to Friday, Dhaka time"
        action={hasSales && hasOrders ? <ViewToggle view={view} onChange={setView} /> : null}
      />

      <div className="mt-4 h-72 px-3">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="weeklyFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--color-primary-500)" stopOpacity={0.28} />
                <stop offset="100%" stopColor="var(--color-primary-500)" stopOpacity={0.02} />
              </linearGradient>
            </defs>

            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: '#94a3b8', fontSize: 12 }} />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={48}
              allowDecimals={false}
              tick={{ fill: '#94a3b8', fontSize: 12 }}
              tickFormatter={(value) => (view === 'sales' ? formatCompact(value) : value)}
            />
            <Tooltip content={<ChartTooltip view={view} />} cursor={{ stroke: '#cbd5e1' }} />
            <Area
              type="monotone"
              dataKey={view}
              stroke="var(--color-primary-600)"
              strokeWidth={2.5}
              fill="url(#weeklyFill)"
              dot={{ r: 4, fill: 'var(--color-primary-600)', stroke: '#fff', strokeWidth: 2 }}
              activeDot={{ r: 5 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}