import { Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card, CardHeader } from '@/components/ui/Card';
import Avatar from '@/components/ui/Avatar';
import { EmptyState } from '@/components/ui/TableParts';
import { useAuth } from '@/hooks/useAuth';
import { timeAgo } from '@/lib/format';
import { cn } from '@/lib/utils';

const DAY_MS = 86_400_000;

const joined = (iso) => {
  const label = timeAgo(iso);
  return label === 'now' ? 'Just now' : `${label} ago`;
};

export default function RecentCustomers({ customers = [] }) {
  const { can } = useAuth();
  const canView = can('customers.view');

  return (
    <Card className="h-full">
      <CardHeader
        title="New customers"
        subtitle="Latest sign-ups"
        action={
          canView && (
            <Link
              to="/customers"
              className="rounded text-xs font-semibold text-primary-600 hover:text-primary-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50"
            >
              View all →
            </Link>
          )
        }
      />

      {customers.length === 0 ? (
        <EmptyState icon={Users} title="No customers yet" text="New sign-ups will appear here." />
      ) : (
        <ul className="mt-3 max-h-[26rem] divide-y divide-slate-100 overflow-y-auto border-t border-slate-100">
          {customers.map((customer) => {
            const fresh = Date.now() - new Date(customer.createdAt).getTime() < DAY_MS;
            const Wrapper = canView ? Link : 'div';

            return (
              <li key={customer.id}>
                <Wrapper
                  {...(canView ? { to: `/customers/${customer.id}` } : {})}
                  className={cn(
                    'flex items-center gap-3 px-5 py-2.5 transition-colors duration-150',
                    canView && 'hover:bg-primary-50/60 focus-visible:bg-primary-50/60 focus-visible:outline-none'
                  )}
                >
                  <Avatar name={customer.name} size="md" />

                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 truncate text-sm font-semibold text-slate-800">
                      <span className="truncate">{customer.name}</span>
                      {fresh && (
                        <span className="shrink-0 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
                          New
                        </span>
                      )}
                    </p>
                    <p className="truncate text-xs text-slate-500">{customer.email}</p>
                  </div>

                  <span className="shrink-0 text-[11px] font-medium text-slate-400" title={new Date(customer.createdAt).toLocaleString()}>
                    {joined(customer.createdAt)}
                  </span>
                </Wrapper>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}