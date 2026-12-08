import { Link } from 'react-router-dom';
import { Card, CardHeader } from '@/components/ui/Card';
import { useAuth } from '@/hooks/useAuth';
import { timeAgo } from '@/lib/format';
import { initialsOf } from '@/lib/user';

export default function RecentCustomers({ customers }) {
  const { can } = useAuth();

  return (
    <Card className="h-full pb-3">
      <CardHeader
        title="New customers"
        action={
          can('customers.view') ? (
            <Link to="/customers" className="text-[11px] font-bold uppercase tracking-wider text-slate-400 transition hover:text-primary-600">
              All
            </Link>
          ) : null
        }
      />

      {customers.length === 0 ? (
        <p className="px-5 py-8 text-center text-xs font-medium text-slate-400">No recent signups.</p>
      ) : (
        <ul className="mt-3 divide-y divide-slate-50 px-2">
          {customers.map((customer) => (
            <li key={customer.id} className="flex items-center gap-3 px-3 py-2.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-primary-100 bg-primary-50 text-xs font-bold text-primary-600">
                {initialsOf(customer.name)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-900">{customer.name}</p>
                <p className="truncate text-xs text-slate-400">{customer.email}</p>
              </div>
              <span className="text-[11px] font-semibold text-slate-400">{timeAgo(customer.createdAt)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}