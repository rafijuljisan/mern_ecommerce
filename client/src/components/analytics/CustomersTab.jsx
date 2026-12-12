import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { UserPlus } from 'lucide-react';
import { EmptyState } from '@/components/ui/TableParts';
import { formatCompact, formatMoney, formatNumber } from '@/lib/format';
import { BarList, ChartTooltip, Section } from './parts';

export default function CustomersTab({ report }) {
  const { customerChart, topCities } = report;
  const data = customerChart.labels.map((label, index) => ({ label, count: customerChart.counts[index] }));
  const hasData = data.some((point) => point.count > 0);

  return (
    <div className="grid gap-6 xl:grid-cols-3">
      <Section
        className="xl:col-span-2"
        title="New customers"
        subtitle={`${formatNumber(report.kpis.newCustomers.value)} sign-ups · ${report.range.label}`}
      >
        {hasData ? (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={16} tick={{ fill: '#94a3b8', fontSize: 12 }} />
                <YAxis tickLine={false} axisLine={false} width={36} allowDecimals={false} tick={{ fill: '#94a3b8', fontSize: 12 }} />
                <Tooltip cursor={{ fill: '#f1f5f9' }} content={<ChartTooltip format={(value) => `${value} new customer(s)`} />} />
                <Bar dataKey="count" name="New customers" fill="var(--color-primary-500)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <EmptyState icon={UserPlus} title="No new customers in this period" />
        )}
      </Section>

      <Section title="Top cities" subtitle="By number of orders">
        <BarList
          emptyText="No orders in this period"
          items={topCities.map((city) => ({
            key: city.city,
            label: city.city,
            meta: formatMoney(city.revenue).replace('.00', '') || formatCompact(city.revenue),
            value: city.orders,
          }))}
        />
      </Section>
    </div>
  );
}