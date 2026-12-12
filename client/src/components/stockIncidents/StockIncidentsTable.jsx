import { Link } from 'react-router-dom';
import { SkeletonRows, Th } from '@/components/ui/TableParts';
import { CLAIM_STATUS, INCIDENT_STATUS } from '@/config/stockIncidents';
import { formatDay } from '@/config/coupons';
import { formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';

const pillBase = 'inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset';
const actionClass = 'text-xs font-semibold transition';

const ucfirst = (value) => (value ? value.charAt(0).toUpperCase() + value.slice(1) : '');

export default function StockIncidentsTable({
  incidents,
  loading = false,
  dimmed = false,
  canClaim,
  canReverse,
  onClaim,
  onReject,
  onReverse,
}) {
  return (
    <div className="overflow-x-auto">
      <table className={cn('min-w-full divide-y divide-slate-200 text-sm transition-opacity', dimmed && 'opacity-60')}>
        <thead className="bg-slate-50">
          <tr>
            <Th>Incident</Th>
            <Th>Product</Th>
            <Th align="right">Qty</Th>
            <Th>Claim</Th>
            <Th>Status</Th>
            <Th />
          </tr>
        </thead>

        <tbody className="divide-y divide-slate-100">
          {loading ? (
            <SkeletonRows columns={6} />
          ) : (
            incidents.map((incident) => {
              const posted = incident.status === 'posted';
              const claim = incident.claim;
              const claimStyle = CLAIM_STATUS[claim.status] ?? CLAIM_STATUS.none;
              const statusStyle = INCIDENT_STATUS[incident.status] ?? INCIDENT_STATUS.posted;

              return (
                <tr key={incident.id} className={cn('align-top hover:bg-slate-50/60', !posted && 'opacity-60')}>
                  <td className="px-3 py-3">
                    <p className="font-bold text-slate-900">
                      {incident.number} · {incident.typeLabel}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {formatDay(incident.incidentDate)}
                      {incident.orderId && (
                        <>
                          {' · '}
                          <Link to={`/orders/${incident.orderId}`} className="text-primary-600 hover:underline">
                            Order {incident.orderNumber}
                          </Link>
                        </>
                      )}
                      {incident.courier && ` · ${ucfirst(incident.courier)}`}
                      {incident.recipientName && ` · to ${incident.recipientName}`}
                    </p>
                    {incident.reason && <p className="mt-0.5 text-xs text-slate-500">{incident.reason}</p>}
                  </td>

                  <td className="px-3 py-3 text-slate-700">
                    <p className="max-w-[16rem] truncate" title={incident.productName}>
                      {incident.productName}
                    </p>
                    {incident.variantName && <p className="text-xs text-slate-400">{incident.variantName}</p>}
                  </td>

                  <td className="px-3 py-3 text-right text-slate-600">{incident.quantity}</td>

                  <td className="px-3 py-3 text-xs">
                    {claim.status === 'none' ? (
                      <span className="text-slate-400">{claim.claimable ? '—' : 'n/a'}</span>
                    ) : (
                      <>
                        <span className={cn(pillBase, claimStyle.pill)}>{claimStyle.label}</span>
                        <p className="mt-1 text-[11px] text-slate-400">
                          ৳{formatMoney(claim.received)} / ৳{formatMoney(claim.amount)}
                        </p>
                      </>
                    )}
                  </td>

                  <td className="px-3 py-3">
                    <span className={cn(pillBase, statusStyle.pill)}>{statusStyle.label}</span>
                    {!posted && incident.reverseReason && (
                      <p className="mt-1 max-w-[12rem] text-[11px] text-slate-400">{incident.reverseReason}</p>
                    )}
                  </td>

                  <td className="whitespace-nowrap px-3 py-3 text-right">
                    <span className="inline-flex items-center gap-3">
                      {canClaim && claim.claimable && ['none', 'rejected'].includes(claim.status) && (
                        <button type="button" onClick={() => onClaim(incident, 'file')} className={cn(actionClass, 'text-primary-600 hover:text-primary-800')}>
                          File claim
                        </button>
                      )}
                      {canClaim && claim.claimable && ['filed', 'partial'].includes(claim.status) && (
                        <>
                          <button type="button" onClick={() => onClaim(incident, 'pay')} className={cn(actionClass, 'text-green-700 hover:text-green-900')}>
                            Record payment
                          </button>
                          <button type="button" onClick={() => onReject(incident)} className={cn(actionClass, 'text-slate-500 hover:text-slate-800')}>
                            Reject
                          </button>
                        </>
                      )}
                      {canReverse && posted && (
                        <button type="button" onClick={() => onReverse(incident)} className={cn(actionClass, 'text-amber-700 hover:text-amber-900')}>
                          Reverse
                        </button>
                      )}
                    </span>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}