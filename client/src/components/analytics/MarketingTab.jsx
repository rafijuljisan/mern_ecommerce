import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { Megaphone } from 'lucide-react';
import Alert from '@/components/ui/Alert';
import { Card, CardHeader } from '@/components/ui/Card';
import { EmptyState, Th } from '@/components/ui/TableParts';
import { sourceColor } from '@/config/analytics';
import { formatMoney, formatNumber } from '@/lib/format';
import { ChartTooltip, Section } from './parts';

function SimpleTable({ headers, rows, empty }) {
  if (!rows.length) return <p className="py-8 text-center text-xs text-slate-400">{empty}</p>;

  return (
    <div className="-mx-5 overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="border-y border-slate-100 bg-slate-50/60">
          <tr>
            {headers.map((header, index) => (
              <Th key={header} align={index === 0 ? undefined : 'right'} className={index === 0 ? 'pl-5' : index === headers.length - 1 ? 'pr-5' : ''}>
                {header}
              </Th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((cells, rowIndex) => (
            <tr key={rowIndex} className="hover:bg-slate-50/60">
              {cells.map((cell, index) => (
                <td
                  key={index}
                  className={`px-3 py-2.5 ${index === 0 ? 'pl-5 font-medium text-slate-800' : 'text-right text-slate-600'} ${index === cells.length - 1 ? 'pr-5' : ''}`}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function MarketingTab({ report }) {
  const { trafficSources, campaigns, coupons } = report;
  const items = trafficSources.items;
  const unknown = items.find((item) => item.key === 'unknown')?.orders ?? 0;
  const mostlyUnknown = trafficSources.total > 0 && unknown / trafficSources.total >= 0.3;

  return (
    <div className="space-y-6">
      {mostlyUnknown && (
        <Alert variant="info">
          {formatNumber(unknown)} of {formatNumber(trafficSources.total)} orders have no traffic source yet. Run{' '}
          <code className="rounded bg-sky-100 px-1 py-0.5 text-xs">npm run traffic:backfill</code> in the server folder to fill in the old
          ones. New storefront orders get a source automatically.
        </Alert>
      )}

      <div className="grid gap-6 xl:grid-cols-3">
        <Section title="Orders by source" subtitle={report.range.label}>
          {items.length === 0 ? (
            <EmptyState icon={Megaphone} title="No orders in this period" />
          ) : (
            <div className="relative h-60">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={items} dataKey="orders" nameKey="label" innerRadius={64} outerRadius={96} paddingAngle={2} stroke="none">
                    {items.map((item) => (
                      <Cell key={item.key} fill={sourceColor(item.key)} />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip format={(value) => `${value} order(s)`} />} />
                </PieChart>
              </ResponsiveContainer>

              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <p className="text-2xl font-extrabold text-slate-900">{formatNumber(trafficSources.total)}</p>
                <p className="text-[11px] font-medium text-slate-500">orders</p>
              </div>
            </div>
          )}
        </Section>

        <Card className="pb-2 xl:col-span-2">
          <CardHeader title="Traffic sources" subtitle="Where your orders came from" />

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-y border-slate-100 bg-slate-50/60">
                <tr>
                  <Th className="pl-5">Source</Th>
                  <Th align="right">Orders</Th>
                  <Th align="right">Share</Th>
                  <Th align="right">Revenue</Th>
                  <Th align="right">Delivered</Th>
                  <Th align="right" className="pr-5">
                    Success rate
                  </Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.key} className="hover:bg-slate-50/60">
                    <td className="py-2.5 pl-5 pr-3">
                      <span className="flex items-center gap-2 font-medium text-slate-800">
                        <span className="size-2.5 shrink-0 rounded-full" style={{ background: sourceColor(item.key) }} aria-hidden="true" />
                        {item.label}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold text-slate-900">{formatNumber(item.orders)}</td>
                    <td className="px-3 py-2.5 text-right text-slate-600">{item.share}%</td>
                    <td className="px-3 py-2.5 text-right text-slate-600">{formatMoney(item.revenue)}</td>
                    <td className="px-3 py-2.5 text-right text-slate-600">{formatNumber(item.delivered)}</td>
                    <td className="py-2.5 pl-3 pr-5 text-right text-slate-600">{item.successRate === null ? '—' : `${item.successRate}%`}</td>
                  </tr>
                ))}
                {items.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-xs text-slate-400">
                      No orders in this period
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Section title="Top campaigns" subtitle="Grouped by utm_campaign">
          <SimpleTable
            headers={['Campaign', 'Source', 'Orders', 'Revenue']}
            empty="No campaign-tagged orders in this period"
            rows={campaigns.map((row) => [row.campaign, row.source, formatNumber(row.orders), formatMoney(row.revenue)])}
          />
        </Section>

        <Section title="Coupon usage" subtitle="How often each code was used on an order">
          <SimpleTable
            headers={['Code', 'Uses', 'Discount given', 'Revenue']}
            empty="No coupons were used in this period"
            rows={coupons.map((row) => [row.code, formatNumber(row.uses), formatMoney(row.discount), formatMoney(row.revenue)])}
          />
        </Section>
      </div>
    </div>
  );
}