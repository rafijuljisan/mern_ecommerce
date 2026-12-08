import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { Card, CardHeader } from '@/components/ui/Card';
import { formatNumber } from '@/lib/format';

const COLORS = ['var(--color-primary-600)', '#10b981', '#f59e0b', '#38bdf8', '#f43f5e'];

export default function BestSellers({ items }) {
  return (
    <Card className="flex h-full flex-col pb-5">
      <CardHeader title="Best selling products" subtitle="By quantity sold, cancelled and returned excluded" />

      {items.length === 0 ? (
        <div className="flex flex-1 items-center justify-center px-5 py-10 text-sm text-slate-400">No sales yet.</div>
      ) : (
        <>
          <div className="mt-2 h-48 px-5">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={items}
                  dataKey="quantity"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={82}
                  paddingAngle={2}
                  stroke="#fff"
                  strokeWidth={2}
                >
                  {items.map((item, index) => (
                    <Cell key={item.name} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => [`${formatNumber(value)} sold`, '']}
                  contentStyle={{ borderRadius: 8, border: 'none', background: '#0f172a', color: '#fff', fontSize: 12 }}
                  itemStyle={{ color: '#fff' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <ul className="mt-3 space-y-2 px-5">
            {items.map((item, index) => (
              <li key={item.name} className="flex items-center gap-2.5 text-sm">
                <span className="size-2.5 shrink-0 rounded-full" style={{ background: COLORS[index % COLORS.length] }} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-slate-700" title={item.name}>
                  {item.name}
                </span>
                <span className="font-semibold text-slate-900">{formatNumber(item.quantity)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}