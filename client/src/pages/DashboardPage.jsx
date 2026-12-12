import { useQuery } from '@tanstack/react-query';
import { Plus, RefreshCw, ShoppingCart } from 'lucide-react';
import { Link } from 'react-router-dom';
import { fetchDashboard } from '@/api/dashboard';
import BestSellers from '@/components/dashboard/BestSellers';
import DashboardSkeleton from '@/components/dashboard/DashboardSkeleton';
import OrderCounters from '@/components/dashboard/OrderCounters';
import QuickAccess from '@/components/dashboard/QuickAccess';
import RecentCustomers from '@/components/dashboard/RecentCustomers';
import RecentOrders from '@/components/dashboard/RecentOrders';
import SalesCards from '@/components/dashboard/SalesCards';
import StatusReport from '@/components/dashboard/StatusReport';
import WeeklyChart from '@/components/dashboard/WeeklyChart';
import VisitorStats from '@/components/analytics/VisitorStats';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useAuth } from '@/hooks/useAuth';
import { usePageTitle } from '@/hooks/usePageTitle';
import { parseApiError } from '@/lib/errors';
import { formatTime } from '@/lib/format';
import { cn } from '@/lib/utils';

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/60 focus-visible:ring-offset-1';

const primaryLink = cn(
  'inline-flex h-8 items-center gap-1.5 rounded-md bg-gradient-to-r from-primary-700 via-primary-600 to-primary-500 px-2.5 text-[13px] font-semibold text-white',
  'shadow-sm shadow-primary-600/30 transition-[box-shadow,filter] duration-150 hover:shadow-md hover:shadow-primary-600/40 hover:brightness-110 active:brightness-95',
  focusRing
);

const outlineLink = cn(
  'inline-flex h-8 items-center gap-1.5 rounded-md border border-primary-600 bg-white px-2.5 text-[13px] font-semibold text-primary-700',
  'transition-colors duration-150 hover:border-primary-700 hover:bg-primary-50 hover:text-primary-800 active:bg-primary-100',
  focusRing
);

function LiveBadge({ fetching, updatedAt }) {
  return (
    <span className="inline-flex h-8 items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600">
      <span className="relative flex size-2" aria-hidden="true">
        {!fetching && <span className="absolute inline-flex size-full rounded-full bg-emerald-400 opacity-70 motion-safe:animate-ping" />}
        <span className={cn('relative inline-flex size-2 rounded-full', fetching ? 'bg-amber-500' : 'bg-emerald-500')} />
      </span>
      {fetching ? 'Syncing…' : `Live · ${formatTime(updatedAt)}`}
    </span>
  );
}

export default function DashboardPage() {
  usePageTitle('Dashboard');

  const { user, can } = useAuth();

  const query = useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: fetchDashboard,
    refetchInterval: 60_000,
  });

  const { data } = query;
  const hasStats = Boolean(data && (data.sales || data.orders || data.products || data.customers || can('dashboard.visitors')));
  const firstName = user?.name?.split(' ')[0] ?? '';

  const dateLabel = data?.today
    ? new Date(`${data.today}T00:00:00`).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })
    : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-3">
          <span
            className="mt-1 hidden h-10 w-1 shrink-0 rounded-full bg-gradient-to-b from-primary-400 to-primary-700 sm:block"
            aria-hidden="true"
          />
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Dashboard</h1>
            <p className="mt-1 text-sm text-slate-500">
              Welcome back{firstName ? `, ${firstName}` : ''}.{dateLabel ? ` Here’s your store overview for ${dateLabel}.` : ' Here’s your store overview.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {data && <LiveBadge fetching={query.isFetching} updatedAt={query.dataUpdatedAt} />}

          <Button variant="secondary" size="sm" onClick={() => query.refetch()} disabled={query.isFetching} aria-label="Refresh dashboard">
            <RefreshCw className={cn('size-4', query.isFetching && 'animate-spin motion-reduce:animate-none')} aria-hidden="true" />
            Refresh
          </Button>

          {can('products.create') && (
            <Link to="/products/new" className={outlineLink}>
              <Plus className="size-4" aria-hidden="true" />
              Add product
            </Link>
          )}

          {can('orders.view') && (
            <Link to="/orders" className={primaryLink}>
              <ShoppingCart className="size-4" aria-hidden="true" />
              View orders
            </Link>
          )}
        </div>
      </div>

      <QuickAccess />

      {query.isPending && <DashboardSkeleton />}

      {query.isError && !data && (
        <Alert variant="error">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{parseApiError(query.error, 'Could not load the dashboard.').message}</span>
            <Button variant="secondary" size="sm" onClick={() => query.refetch()}>
              Try again
            </Button>
          </div>
        </Alert>
      )}

      {data && !hasStats && (
        <Card className="p-8 text-center text-sm font-medium text-slate-400">
          You don&apos;t have access to any dashboard statistics yet. Use the shortcuts above to navigate.
        </Card>
      )}

      {data?.sales && <SalesCards sales={data.sales} weekly={data.weekly} />}

      {data?.orders && <OrderCounters orders={data.orders} />}

      {can('dashboard.visitors') && <VisitorStats compact />}

      {(data?.weekly || data?.products) && (
        <div className="grid gap-6 xl:grid-cols-3">
          {data.weekly && (
            <div className={cn(data.products ? 'xl:col-span-2' : 'xl:col-span-3')}>
              <WeeklyChart weekly={data.weekly} today={data.today} />
            </div>
          )}

          {data.products && (
            <div className={cn(!data.weekly && 'xl:col-span-3')}>
              <BestSellers items={data.products.bestSelling} />
            </div>
          )}
        </div>
      )}

      {(data?.orders || data?.customers) && (
        <div className="grid gap-6 xl:grid-cols-3">
          {data.orders && (
            <div className={cn(data.customers ? 'xl:col-span-2' : 'xl:col-span-3')}>
              <StatusReport breakdown={data.orders.statusBreakdown} total={data.orders.total} />
            </div>
          )}

          {data.customers && (
            <div className={cn(!data.orders && 'xl:col-span-3')}>
              <RecentCustomers customers={data.customers.recent} />
            </div>
          )}
        </div>
      )}

      {data?.orders && <RecentOrders orders={data.orders.recent} />}
    </div>
  );
}