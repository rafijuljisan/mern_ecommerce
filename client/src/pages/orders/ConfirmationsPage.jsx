import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Banknote, CheckCircle2, Users } from 'lucide-react';
import { fetchConfirmations } from '@/api/orders';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import DateRangeFilter from '@/components/ui/DateRangeFilter';
import { TONES } from '@/config/quickAccess';
import { usePageTitle } from '@/hooks/usePageTitle';
import { dhakaToday } from '@/lib/dates';
import { parseApiError } from '@/lib/errors';
import { formatMoney, formatNumber } from '@/lib/format';
import { initialsOf } from '@/lib/user';
import { cn } from '@/lib/utils';

function Stat({ label, value, icon: Icon, tone }) {
  return (
    <Card className="flex items-center gap-4 p-5">
      <span className={cn('flex size-11 shrink-0 items-center justify-center rounded-xl', TONES[tone])}>
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-slate-500">{label}</p>
        <p className="truncate text-xl font-extrabold text-slate-900">{value}</p>
      </div>
    </Card>
  );
}

export default function ConfirmationsPage() {
  usePageTitle('Order confirmations');

  const [range, setRange] = useState(() => ({ from: dhakaToday(), to: dhakaToday() }));

  const query = useQuery({
    queryKey: ['admin', 'orders', 'confirmations', range.from, range.to],
    queryFn: () => fetchConfirmations(range),
  });

  const rows = query.data ?? [];
  const totalOrders = rows.reduce((sum, row) => sum + row.orders, 0);
  const totalValue = rows.reduce((sum, row) => sum + row.value, 0);
  const top = rows[0]?.orders ?? 0;

  const ordersLink = (row) => {
    const params = new URLSearchParams({ confirmedBy: row.userId });
    if (range.from) params.set('confirmedFrom', range.from);
    if (range.to) params.set('confirmedTo', range.to);
    return `/orders?${params.toString()}`;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Order confirmations</h1>
        <p className="mt-1 text-sm text-slate-500">
          Who confirmed how many orders. An order counts for the first person who moved it into Processing.
        </p>
      </div>

      <Card className="p-5">
        <p className="mb-2.5 text-xs font-semibold text-slate-600">Confirmed between</p>
        <div className="max-w-md">
          <DateRangeFilter from={range.from} to={range.to} onChange={(from, to) => setRange({ from, to })} />
        </div>
      </Card>

      {query.isError ? (
        <Alert variant="error">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{parseApiError(query.error, 'Could not load the report.').message}</span>
            <Button variant="secondary" size="sm" onClick={() => query.refetch()}>
              Try again
            </Button>
          </div>
        </Alert>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Stat label="Orders confirmed" value={query.isPending ? '…' : formatNumber(totalOrders)} icon={CheckCircle2} tone="emerald" />
            <Stat label="Confirmed value" value={query.isPending ? '…' : formatMoney(totalValue)} icon={Banknote} tone="blue" />
            <Stat label="Staff involved" value={query.isPending ? '…' : formatNumber(rows.length)} icon={Users} tone="purple" />
          </div>

          <Card className="overflow-hidden">
            <CardHeader title="Leaderboard" subtitle="Ranked by orders confirmed" className="pb-4" />

            {query.isPending ? (
              <div className="space-y-3 px-5 pb-5">
                {Array.from({ length: 4 }, (_, i) => (
                  <div key={i} className="h-12 animate-pulse rounded-lg bg-slate-100" />
                ))}
              </div>
            ) : rows.length === 0 ? (
              <p className="border-t border-slate-100 px-5 py-14 text-center text-sm text-slate-400">
                No orders were confirmed in this period.
              </p>
            ) : (
              <div className="overflow-x-auto border-t border-slate-100">
                <table className="min-w-full text-left">
                  <thead className="bg-slate-50/70">
                    <tr>
                      {['#', 'Staff', 'Orders', 'Value', 'Average', ''].map((header, index) => (
                        <th
                          key={header || 'action'}
                          scope="col"
                          className={cn(
                            'px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-400',
                            index >= 2 && index <= 4 && 'text-right'
                          )}
                        >
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((row, index) => (
                      <tr key={row.userId ?? 'unknown'} className="transition-colors hover:bg-slate-50/70">
                        <td className="w-12 px-5 py-3.5 text-sm font-bold text-slate-400">{index + 1}</td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-50 text-xs font-bold text-primary-700">
                              {initialsOf(row.name)}
                            </span>
                            <span className="text-sm font-semibold text-slate-900">{row.name}</span>
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="ml-auto flex w-40 flex-col items-end gap-1">
                            <span className="text-sm font-bold text-slate-900">{formatNumber(row.orders)}</span>
                            <span className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                              <span
                                className="block h-full rounded-full bg-primary-500"
                                style={{ width: `${top ? (row.orders / top) * 100 : 0}%` }}
                              />
                            </span>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right text-sm font-semibold text-slate-800">{formatMoney(row.value)}</td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right text-sm text-slate-600">
                          {formatMoney(row.orders ? row.value / row.orders : 0)}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          {row.userId && (
                            <Link to={ordersLink(row)} className="text-xs font-semibold text-primary-600 transition hover:text-primary-700">
                              View orders
                            </Link>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}