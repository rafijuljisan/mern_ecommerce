import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Eye } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { fetchVisitors } from '@/api/analytics';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { VISITOR_RANGES } from '@/config/analytics';
import { parseApiError } from '@/lib/errors';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { BarList, ChartTooltip, Section, Segmented } from './parts';

const sinceFormat = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Dhaka', month: 'short', day: 'numeric', year: 'numeric' });

function LiveCard({ live }) {
  const online = live.visitors > 0;

  return (
    <Card className="flex flex-col p-4">
      <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
        <span className="relative flex size-2.5">
          <span className={cn('absolute inline-flex size-full rounded-full bg-emerald-400 opacity-75', online && 'animate-ping')} />
          <span className={cn('relative inline-flex size-2.5 rounded-full', online ? 'bg-emerald-500' : 'bg-slate-300')} />
        </span>
        Live now
      </div>

      <p className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">{formatNumber(live.visitors)}</p>
      <p className="text-[11px] text-slate-500">{live.visitors === 1 ? 'visitor' : 'visitors'} on the store</p>

      {live.pages.length > 0 && (
        <ul className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-[11px] text-slate-600">
          {live.pages.map((page) => (
            <li key={page.path} className="flex items-center justify-between gap-2">
              <span className="truncate font-medium">{page.path}</span>
              <span className="shrink-0 font-semibold text-slate-900">{page.visitors}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Tile({ label, stats }) {
  return (
    <Card className="p-4">
      <p className="text-xs font-semibold text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900">{formatNumber(stats.visitors)}</p>
      <p className="mt-1 text-[11px] text-slate-500">
        {formatNumber(stats.pageViews)} views · {formatNumber(stats.sessions)} visits
      </p>
    </Card>
  );
}

function Skeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5" role="status" aria-label="Loading visitors">
      {Array.from({ length: 5 }, (_, index) => (
        <Card key={index} className="space-y-3 p-4">
          <div className="h-3 w-20 animate-pulse rounded bg-slate-200/70" />
          <div className="h-7 w-16 animate-pulse rounded bg-slate-200/70" />
          <div className="h-3 w-28 animate-pulse rounded bg-slate-200/70" />
        </Card>
      ))}
    </div>
  );
}

/** compact = the dashboard widget (live, four tiles, top pages and sources); full = the Analytics tab. */
export default function VisitorStats({ compact = false }) {
  const [range, setRange] = useState('7d');

  const query = useQuery({
    queryKey: ['admin', 'visitors', range],
    queryFn: () => fetchVisitors(range),
    refetchInterval: 30_000,
    placeholderData: keepPreviousData,
  });

  const { data } = query;
  const empty = data && data.periods.total.sessions === 0;

  return (
    <section className="space-y-4" aria-label="Visitors">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Eye className="size-4 text-primary-600" aria-hidden="true" />
            Visitors
          </h2>
          {data?.trackingSince && <p className="mt-0.5 text-xs text-slate-500">Tracking since {sinceFormat.format(new Date(data.trackingSince))}</p>}
        </div>

        <div className="flex items-center gap-3">
          <Segmented label="Visitor range" size="sm" options={VISITOR_RANGES} value={range} onChange={setRange} />
          {compact && (
            <Link to="/analytics?tab=visitors" className="text-xs font-semibold text-primary-600 hover:text-primary-700">
              Full report
            </Link>
          )}
        </div>
      </div>

      {query.isPending && <Skeleton />}

      {query.isError && !data && (
        <Alert variant="error">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{parseApiError(query.error, 'Could not load the visitor statistics.').message}</span>
            <Button variant="secondary" size="sm" onClick={() => query.refetch()}>
              Try again
            </Button>
          </div>
        </Alert>
      )}

      {empty && (
        <Alert variant="info">No visits recorded yet. They appear here as soon as the storefront tracking script is running.</Alert>
      )}

      {data && !empty && (
        <>
          <div className={cn('grid gap-4 sm:grid-cols-2', compact ? 'xl:grid-cols-5' : 'xl:grid-cols-6')}>
            <LiveCard live={data.live} />
            <Tile label="Today" stats={data.periods.today} />
            <Tile label="Yesterday" stats={data.periods.yesterday} />
            <Tile label="This week" stats={data.periods.week} />
            <Tile label="This month" stats={data.periods.month} />
            {!compact && <Tile label="All time" stats={data.periods.total} />}
          </div>

          {!compact && data.trend.length > 1 && (
            <Section title="Visitors per day" subtitle={`${data.range.label} · ${formatNumber(data.range.visitors)} visitors, ${formatNumber(data.range.pageViews)} page views`}>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.trend.map((point) => ({ ...point, label: point.date.slice(5) }))} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="visitorFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--color-primary-500)" stopOpacity={0.28} />
                        <stop offset="100%" stopColor="var(--color-primary-500)" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={16} tick={{ fill: '#94a3b8', fontSize: 12 }} />
                    <YAxis tickLine={false} axisLine={false} width={36} allowDecimals={false} tick={{ fill: '#94a3b8', fontSize: 12 }} />
                    <Tooltip
                      cursor={{ stroke: '#cbd5e1' }}
                      content={<ChartTooltip format={(value) => formatNumber(value)} />}
                    />
                    <Area type="monotone" dataKey="pageViews" name="Page views" stroke="#94a3b8" strokeWidth={1.5} fill="none" />
                    <Area type="monotone" dataKey="visitors" name="Visitors" stroke="var(--color-primary-600)" strokeWidth={2.5} fill="url(#visitorFill)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Section>
          )}

          <div className={cn('grid gap-6', compact ? 'xl:grid-cols-2' : 'md:grid-cols-2 xl:grid-cols-3')}>
            <Section title="Top pages" subtitle={`${data.range.label} · by page views`}>
              <BarList
                format={(value) => `${formatNumber(value)} views`}
                items={data.panels.pages.map((page) => ({ key: page.path, label: page.path, meta: `${page.visitors} visitors`, value: page.views }))}
              />
            </Section>

            <Section title="Traffic sources" subtitle={`${data.range.label} · unique visitors`}>
              <BarList
                items={data.panels.sources.map((source) => ({ key: `${source.label}-${source.meta}`, label: source.label, meta: source.meta, value: source.visitors }))}
              />
            </Section>

            {!compact && (
              <>
                <Section title="Devices" subtitle="Unique visitors">
                  <BarList items={data.panels.devices.map((row) => ({ key: row.label, label: row.label, value: row.visitors }))} />
                </Section>

                <Section title="Browsers" subtitle="Unique visitors">
                  <BarList items={data.panels.browsers.map((row) => ({ key: row.label, label: row.label, value: row.visitors }))} />
                </Section>

                <Section title="Countries" subtitle="Needs a CDN that sends the visitor's country">
                  <BarList
                    emptyText="No country data yet"
                    items={data.panels.countries.map((row) => ({ key: row.code ?? 'unknown', label: row.label, meta: row.code, value: row.visitors }))}
                  />
                </Section>

                <Section title="Cities" subtitle="Needs a CDN that sends the visitor's city">
                  <BarList emptyText="No city data yet" items={data.panels.cities.map((row) => ({ key: row.label, label: row.label, value: row.visitors }))} />
                </Section>
              </>
            )}
          </div>
        </>
      )}
    </section>
  );
}