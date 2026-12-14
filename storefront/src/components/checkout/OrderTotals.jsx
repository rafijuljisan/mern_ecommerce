import useMoney from '@/hooks/useMoney';
import { cn } from '@/lib/utils';

function Row({ label, children, className }) {
  return (
    <div className={cn('flex items-baseline justify-between gap-4', className)}>
      <dt className="text-ink-soft">{label}</dt>
      <dd className="font-semibold tabular-nums">{children}</dd>
    </div>
  );
}

/** Subtotal, discount, shipping and total, exactly as priced by the server. */
export default function OrderTotals({ quote }) {
  const money = useMoney();
  const data = quote.data;

  if (!data) {
    return <div className="h-24 animate-pulse rounded-control bg-sunken" aria-hidden="true" />;
  }

  const { summary, shipping, coupon } = data;

  return (
    <dl className={cn('space-y-2 text-sm transition-opacity', quote.isFetching && 'opacity-60')} aria-busy={quote.isFetching}>
      <Row label={`Subtotal (${summary.itemCount} ${summary.itemCount === 1 ? 'item' : 'items'})`}>{money(summary.subtotal)}</Row>

      {summary.discount > 0 && (
        <Row label={`Discount${coupon?.code ? ` (${coupon.code})` : ''}`} className="text-success">
          −{money(summary.discount)}
        </Row>
      )}

      <Row label={`Shipping${shipping.zone ? ` · ${shipping.zone.name}` : ''}`}>
        {!shipping.zone ? '—' : summary.shipping === 0 ? <span className="text-success">Free</span> : money(summary.shipping)}
      </Row>

      {shipping.amountToFree > 0 && summary.shipping > 0 && (
        <p className="text-xs text-ink-faint">Add {money(shipping.amountToFree)} more for free delivery.</p>
      )}

      <Row label="Total" className="border-t border-line pt-3 text-base">
        <span className="text-lg font-bold">{money(summary.total)}</span>
      </Row>
    </dl>
  );
}
