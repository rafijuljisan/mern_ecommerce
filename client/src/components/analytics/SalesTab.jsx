import { useState } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BarChart3 } from 'lucide-react';
import { EmptyState } from '@/components/ui/TableParts';
import { formatCompact, formatMoney, formatNumber, methodLabel } from '@/lib/format';
import { statusStyle } from '@/lib/status';
import { cn } from '@/lib/utils';
import { BarList, ChartTooltip, Section, Segmented } from './parts';

const VIEWS = [
  { id: 'revenue', label: 'Revenue' },
  { id: 'orders', label: 'Orders' },
];

export default function SalesTab({ report }) {
  const [view, setView] = useState('revenue');
  const { revenueChart, statusBreakdown, paymentMethods } = report;

  const data = revenueChart.labels.map((label, index) => ({
    label,
    revenue: revenueChart.revenue[index],
    orders: revenueChart.orders[index],
  }));
  const hasData = data.some((point) => point.revenue > 0 || point.orders > 0);

  return (
    <div className="grid gap-6 xl:grid-cols-3">
      <Section
        className="xl:col-span-2"
        title={view === 'revenue' ? 'Revenue over time' : 'Orders over time'}
        subtitle={report.range.label}
        action={<Segmented label="Chart series" size="sm" options={VIEWS} value={view} onChange={setView} />}
      >
        {hasData ? (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-primary-500)" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="var(--color-primary-500)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={16} tick={{ fill: '#94a3b8', fontSize: 12 }} />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={48}
                  allowDecimals={false}
                  tick={{ fill: '#94a3b8', fontSize: 12 }}
                  tickFormatter={(value) => (view === 'revenue' ? formatCompact(value) : value)}
                />
                <Tooltip
                  cursor={{ stroke: '#cbd5e1' }}
                  content={<ChartTooltip format={(value) => (view === 'revenue' ? formatMoney(value) : `${value} order(s)`)} />}
                />
                <Area
                  type="monotone"
                  dataKey={view}
                  stroke="var(--color-primary-600)"
                  strokeWidth={2.5}
                  fill="url(#salesFill)"
                  dot={data.length <= 31 ? { r: 3, fill: 'var(--color-primary-600)', stroke: '#fff', strokeWidth: 2 } : false}
                  activeDot={{ r: 5 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <EmptyState icon={BarChart3} title="No orders in this period" text="Pick another period to see the trend." />
        )}
      </Section>

      <Section title="Order status" subtitle={`${formatNumber(statusBreakdown.total)} orders`}>
        <div className="space-y-3.5">
          {statusBreakdown.items.map(({ key, label, color, count, percent }) => (
            <div key={key}>
              <div className="mb-1 flex justify-between text-xs font-semibold text-slate-700">
                <span>
                  {label} ({count})
                </span>
                <span>{Math.round(percent)}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div className={cn('h-2 rounded-full transition-all', statusStyle(color).bar)} style={{ width: `${percent}%` }} />
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section className="xl:col-span-3" title="Payment methods" subtitle="Revenue per method, with the number of orders">
        <BarList
          format={formatMoney}
          emptyText="No orders in this period"
          items={paymentMethods.map((row) => ({
            key: row.method,
            label: methodLabel(row.method),
            meta: `${row.orders} order${row.orders === 1 ? '' : 's'}`,
            value: row.revenue,
          }))}
        />
      </Section>
    </div>
  );
}