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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Dashboard</h1>
          <p className="mt-1 text-sm text-slate-500">
            Welcome back{firstName ? `, ${firstName}` : ''}. Here is what&apos;s happening with your store today.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {data && (
            <span className="mr-1 hidden text-xs text-slate-400 md:inline">Updated {formatTime(query.dataUpdatedAt)}</span>
          )}

          <Button variant="secondary" size="sm" onClick={() => query.refetch()} disabled={query.isFetching} aria-label="Refresh dashboard">
            <RefreshCw className={cn('size-4', query.isFetching && 'animate-spin')} aria-hidden="true" />
            Refresh
          </Button>

          {can('products.create') && (
            <Link
              to="/products/new"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <Plus className="size-4" aria-hidden="true" />
              Add product
            </Link>
          )}

          {can('orders.view') && (
            <Link
              to="/orders"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary-600 px-3 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-700"
            >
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

      {data?.sales && <SalesCards sales={data.sales} />}

      {data?.orders && <OrderCounters orders={data.orders} />}

      {can('dashboard.visitors') && <VisitorStats compact />}

      {(data?.weekly || data?.products) && (
        <div className="grid gap-6 xl:grid-cols-3">
          {data.weekly && (
            <div className={cn(data.products ? 'xl:col-span-2' : 'xl:col-span-3')}>
              <WeeklyChart weekly={data.weekly} />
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