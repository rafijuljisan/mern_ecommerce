import { ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Avatar from '@/components/ui/Avatar';
import { SkeletonRows, Th } from '@/components/ui/TableParts';
import Tag from '@/components/ui/Tag';
import { formatDhakaDate } from '@/config/staff';
import { formatMoney, formatNumber, timeAgo } from '@/lib/format';
import { cn } from '@/lib/utils';

export default function CustomersTable({ customers, loading, dimmed }) {
  const navigate = useNavigate();

  return (
    <div className="overflow-x-auto">
      <table className={cn('w-full min-w-[820px] text-left text-sm transition-opacity', dimmed && 'opacity-60')}>
        <thead className="border-b border-slate-200 bg-slate-50">
          <tr>
            <Th>Customer</Th>
            <Th>Phone</Th>
            <Th align="right">Orders</Th>
            <Th align="right">Spent</Th>
            <Th>Joined</Th>
            <Th className="w-10" />
          </tr>
        </thead>

        <tbody className="divide-y divide-slate-100">
          {loading ? (
            <SkeletonRows columns={6} />
          ) : (
            customers.map((customer) => (
              <tr
                key={customer.id}
                onClick={() => navigate(`/customers/${customer.id}`)}
                className="cursor-pointer transition-colors hover:bg-slate-50"
              >
                <td className="px-3 py-2">
                  <div className="flex items-center gap-3">
                    <Avatar name={customer.name} src={customer.avatar} />
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 truncate font-semibold text-slate-900">
                        {customer.name}
                        {customer.isGuest && <Tag color="amber">Guest</Tag>}
                      </p>
                      <p className="truncate text-xs text-slate-500">{customer.email ?? 'No email'}</p>
                    </div>
                  </div>
                </td>

                <td className="whitespace-nowrap px-3 py-2 tabular-nums text-slate-700">{customer.phone ?? <span className="text-slate-300">—</span>}</td>

                <td className="px-3 py-2 text-right">
                  <p className="font-semibold tabular-nums text-slate-900">{formatNumber(customer.orders)}</p>
                  {customer.lastOrderAt && <p className="text-[11px] text-slate-500">last {timeAgo(customer.lastOrderAt)} ago</p>}
                </td>

                <td className="px-3 py-2 text-right">
                  <p className="font-bold tabular-nums text-slate-900">{formatMoney(customer.spent)}</p>
                  {customer.orderValue > customer.spent && (
                    <p className="text-[11px] text-slate-500">of {formatMoney(customer.orderValue)} ordered</p>
                  )}
                </td>

                <td className="whitespace-nowrap px-3 py-2 text-slate-600">{formatDhakaDate(customer.createdAt)}</td>

                <td className="px-3 py-2 text-right">
                  <a
                    href={`/customers/${customer.id}`}
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      navigate(`/customers/${customer.id}`);
                    }}
                    aria-label={`Open ${customer.name}`}
                    className="inline-flex rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-primary-600"
                  >
                    <ChevronRight className="size-4" aria-hidden="true" />
                  </a>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}