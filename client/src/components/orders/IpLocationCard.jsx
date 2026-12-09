import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink, MapPin } from 'lucide-react';
import { fetchIpLocation, ipLocationKey } from '@/api/orderFraud';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { parseApiError } from '@/lib/errors';
import { cn } from '@/lib/utils';

const LEVEL_STYLES = {
  match: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  mismatch: 'border-red-200 bg-red-50 text-red-800',
  suspicious: 'border-red-200 bg-red-50 text-red-800',
  unreliable: 'border-amber-200 bg-amber-50 text-amber-800',
  unknown: 'border-slate-200 bg-slate-50 text-slate-700',
};

/** Where the order was placed from. Loaded on request (the free lookup API allows 45 calls a minute). */
export default function IpLocationCard({ order }) {
  const [requested, setRequested] = useState(false);

  const query = useQuery({
    queryKey: ipLocationKey(order.id),
    queryFn: () => fetchIpLocation(order.id),
    enabled: requested && Boolean(order.ipAddress),
    retry: false,
    staleTime: 30 * 60_000,
  });

  const geo = query.data;

  return (
    <Card>
      <CardHeader
        title="IP location"
        subtitle={order.ipAddress ?? 'No IP recorded'}
        action={
          order.ipAddress && !requested ? (
            <Button variant="secondary" size="sm" onClick={() => setRequested(true)}>
              <MapPin className="size-4" aria-hidden="true" />
              Check location
            </Button>
          ) : null
        }
      />

      {!order.ipAddress && <p className="px-5 pb-5 pt-3 text-sm text-slate-500">This order has no IP address, for example a manual order.</p>}

      <div className="space-y-3 px-5 pb-5 pt-3">
        {query.isPending && requested && order.ipAddress && <p className="text-sm text-slate-500">Looking up…</p>}

        {query.isError && (
          <Alert variant="error">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>{parseApiError(query.error, 'Could not look up this IP.').message}</span>
              <Button variant="secondary" size="sm" onClick={() => query.refetch()}>
                Try again
              </Button>
            </div>
          </Alert>
        )}

        {geo && (
          <>
            <div className={cn('rounded-lg border px-3 py-2.5 text-xs font-semibold', LEVEL_STYLES[geo.level] ?? LEVEL_STYLES.unknown)}>
              {geo.label}
              {geo.notes.length > 0 && (
                <ul className="mt-1 list-disc space-y-0.5 pl-4 font-medium">
                  {geo.notes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              )}
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
              {[
                ['City', geo.city],
                ['Region', geo.region],
                ['Country', geo.country],
                ['ISP', geo.isp],
              ].map(([key, value]) => (
                <div key={key}>
                  <dt className="text-xs text-slate-500">{key}</dt>
                  <dd className="font-medium text-slate-900">{value || '—'}</dd>
                </div>
              ))}
            </dl>

            <a
              href={geo.mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700"
            >
              Open on map <ExternalLink className="size-3.5" aria-hidden="true" />
            </a>
          </>
        )}
      </div>
    </Card>
  );
}