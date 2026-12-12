import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Eye, Megaphone, Package, RefreshCw, TrendingUp, Users } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { ANALYTICS_KEY, downloadExport, fetchReport } from '@/api/analytics';
import AnalyticsToolbar from '@/components/analytics/AnalyticsToolbar';
import CustomersTab from '@/components/analytics/CustomersTab';
import KpiCards from '@/components/analytics/KpiCards';
import MarketingTab from '@/components/analytics/MarketingTab';
import ProductsTab from '@/components/analytics/ProductsTab';
import SalesTab from '@/components/analytics/SalesTab';
import VisitorStats from '@/components/analytics/VisitorStats';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import PageHeader from '@/components/ui/PageHeader';
import { PERIODS } from '@/config/analytics';
import { useAuth } from '@/hooks/useAuth';
import { usePageTitle } from '@/hooks/usePageTitle';
import { parseApiError } from '@/lib/errors';
import { cn } from '@/lib/utils';

const TABS = [
  { id: 'sales', label: 'Sales', icon: TrendingUp },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'marketing', label: 'Marketing', icon: Megaphone },
  { id: 'visitors', label: 'Visitors', icon: Eye, can: 'dashboard.visitors' },
];

function ReportSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading report">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Card key={index} className="space-y-3 p-5">
            <div className="h-3 w-24 animate-pulse rounded bg-slate-200/70" />
            <div className="h-7 w-32 animate-pulse rounded bg-slate-200/70" />
          </Card>
        ))}
      </div>
      <Card className="p-5">
        <div className="h-72 w-full animate-pulse rounded bg-slate-200/70" />
      </Card>
    </div>
  );
}

export default function AnalyticsPage() {
  usePageTitle('Analytics');

  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const [exporting, setExporting] = useState('');
  const [exportError, setExportError] = useState('');

  const tabs = TABS.filter((tab) => !tab.can || can(tab.can));
  const tab = tabs.find((item) => item.id === params.get('tab'))?.id ?? 'sales';
  const period = PERIODS.some((item) => item.id === params.get('period')) ? params.get('period') : 'monthly';
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  const basis = params.get('basis') === 'paid' ? 'paid' : 'sales';

  const update = (patch) =>
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        for (const [key, value] of Object.entries(patch)) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        return next;
      },
      { replace: true }
    );

  const filters = { period, from, to, basis };
  const ready = period !== 'custom' || Boolean(from && to);

  const query = useQuery({
    queryKey: [...ANALYTICS_KEY, 'report', filters],
    queryFn: () => fetchReport(filters),
    enabled: tab !== 'visitors' && ready,
    placeholderData: keepPreviousData,
  });

  const { data } = query;

  async function onExport(kind) {
    setExporting(kind);
    setExportError('');
    try {
      await downloadExport(kind, filters);
    } catch (error) {
      setExportError(parseApiError(error, 'The export failed. Please try again.').message);
    } finally {
      setExporting('');
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Reports & analytics" subtitle="Sales, products, customers, marketing and store visitors.">
        {tab !== 'visitors' && (
          <Button variant="secondary" size="sm" onClick={() => query.refetch()} disabled={query.isFetching || !ready} aria-label="Refresh report">
            <RefreshCw className={cn('size-4', query.isFetching && 'animate-spin')} aria-hidden="true" />
            Refresh
          </Button>
        )}
      </PageHeader>

      <div className="flex gap-1 overflow-x-auto border-b border-slate-200" role="tablist" aria-label="Report sections">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => update({ tab: id === 'sales' ? '' : id })}
            className={cn(
              '-mb-px flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition',
              tab === id ? 'border-primary-600 text-primary-700' : 'border-transparent text-slate-500 hover:text-slate-800'
            )}
          >
            <Icon className="size-4" aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>

      {tab === 'visitors' ? (
        <VisitorStats />
      ) : (
        <>
          <AnalyticsToolbar
            period={period}
            from={from}
            to={to}
            basis={basis}
            onChange={update}
            onExport={onExport}
            exporting={exporting}
            rangeLabel={data?.range.label}
            showExports={ready}
          />

          {exportError && <Alert variant="error">{exportError}</Alert>}

          {query.isError && !data && (
            <Alert variant="error">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>{parseApiError(query.error, 'Could not load the report.').message}</span>
                <Button variant="secondary" size="sm" onClick={() => query.refetch()}>
                  Try again
                </Button>
              </div>
            </Alert>
          )}

          {ready && query.isPending && <ReportSkeleton />}

          {data && (
            <div className={cn('space-y-6 transition-opacity', query.isPlaceholderData && 'opacity-60')}>
              <KpiCards kpis={data.kpis} />

              {tab === 'sales' && <SalesTab report={data} />}
              {tab === 'products' && <ProductsTab report={data} />}
              {tab === 'customers' && <CustomersTab report={data} />}
              {tab === 'marketing' && <MarketingTab report={data} />}
            </div>
          )}
        </>
      )}
    </div>
  );
}