import { ExternalLink } from 'lucide-react';
import StatusBadge from '@/components/track/StatusBadge';
import TrackStepper from '@/components/track/TrackStepper';
import {
  STATUS_NOTICES,
  TONE_CLASSES,
  courierLabel,
  paymentMethodLabel,
  paymentStatusLabel,
  stepOfStatus,
} from '@/config/tracking';
import useMoney from '@/hooks/useMoney';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

// Tracking links come from the courier; only ever open real web addresses.
const isWebLink = (url) => /^https?:\/\//i.test(String(url ?? ''));

/** One order: status, progress, parcel, delivery and payment details, items, totals and history. */
export default function OrderResult({ order }) {
  const formatMoney = useMoney();

  const step = stepOfStatus(order.status);
  const notice = STATUS_NOTICES[order.status];
  const courier = courierLabel(order.courier);
  const shipping = Number(order.shippingCost) || 0;
  const discount = Number(order.discount) || 0;
  const items = order.items ?? [];
  const history = order.history ?? [];
  const destination = [order.address, order.city].filter(Boolean).join(', ');

  return (
    <section className="sf-panel space-y-6 p-5 sm:p-6" aria-label={`Order ${order.orderNumber}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-lg">Order #{order.orderNumber}</h2>
          <p className="mt-0.5 text-xs text-ink-faint">Placed {formatDateTime(order.createdAt)}</p>
        </div>
        <StatusBadge status={order.status} label={order.statusLabel} />
      </div>

      {step !== null && <TrackStepper current={step} />}

      {notice && (
        <p role="status" className={cn('rounded-control px-4 py-3 text-sm font-medium', TONE_CLASSES[notice.tone])}>
          {notice.text}
        </p>
      )}

      {order.trackingNumber && (
        <div className="flex flex-col gap-3 rounded-control bg-sunken px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="sf-eyebrow">{courier ? `${courier} tracking number` : 'Tracking number'}</p>
            <p className="mt-0.5 break-all font-mono text-sm font-bold text-ink">{order.trackingNumber}</p>
          </div>

          {isWebLink(order.trackingUrl) && (
            <a href={order.trackingUrl} target="_blank" rel="noopener noreferrer" className="sf-btn sf-btn--ghost sf-btn--sm shrink-0">
              Track parcel
              <ExternalLink className="size-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      )}

      <div className="grid gap-4 text-sm sm:grid-cols-2">
        <div>
          <p className="sf-eyebrow mb-1">Shipping to</p>
          <p className="font-semibold text-ink">{order.customerName}</p>
          {destination && <p className="mt-0.5 text-xs text-ink-soft">{destination}</p>}
        </div>

        <div>
          <p className="sf-eyebrow mb-1">Payment</p>
          <p className="font-semibold text-ink">{paymentMethodLabel(order.paymentMethod)}</p>
          <p className={cn('mt-0.5 text-xs font-bold', order.paymentStatus === 'paid' ? 'text-success' : 'text-warn')}>
            {paymentStatusLabel(order.paymentStatus)}
          </p>
        </div>

        {order.zone && (
          <div className="flex items-center justify-between gap-4 border-t border-line pt-3 sm:col-span-2">
            <div>
              <p className="sf-eyebrow mb-1">Delivery</p>
              <p className="font-semibold text-ink">{order.zone}</p>
              {order.weightKg ? <p className="text-xs text-ink-soft">{Number(order.weightKg).toFixed(2)} kg</p> : null}
            </div>
            <span className={cn('text-sm font-bold', shipping === 0 ? 'text-success' : 'text-ink')}>
              {shipping === 0 ? 'Free shipping' : formatMoney(shipping)}
            </span>
          </div>
        )}
      </div>

      <div className="border-t border-line pt-5">
        <h3 className="sf-eyebrow mb-3">Items ordered</h3>

        <ul className="divide-y divide-line">
          {items.map((item, index) => (
            <li key={`${item.productName}-${item.variantName ?? ''}-${index}`} className="flex items-start justify-between gap-4 py-2.5">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink">{item.productName}</p>
                {item.variantName && <p className="mt-0.5 text-[11px] font-semibold text-accent-ink">{item.variantName}</p>}
                <p className="mt-0.5 text-xs text-ink-faint">
                  Qty {item.quantity} × {formatMoney(item.unitPrice)}
                </p>
              </div>
              <span className="shrink-0 text-sm font-bold text-ink">{formatMoney(item.subtotal)}</span>
            </li>
          ))}
        </ul>

        <dl className="mt-4 space-y-1.5 border-t border-line pt-4 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-ink-soft">Subtotal</dt>
            <dd className="font-semibold text-ink">{formatMoney(order.subtotal)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-ink-soft">Delivery</dt>
            <dd className="font-semibold text-ink">{shipping === 0 ? 'Free' : formatMoney(shipping)}</dd>
          </div>
          {discount > 0 && (
            <div className="flex justify-between gap-4">
              <dt className="text-ink-soft">Discount</dt>
              <dd className="font-semibold text-success">−{formatMoney(discount)}</dd>
            </div>
          )}
          <div className="flex items-center justify-between gap-4 pt-2">
            <dt className="font-bold text-ink">Total</dt>
            <dd className="text-xl font-extrabold text-accent-ink">{formatMoney(order.total)}</dd>
          </div>
        </dl>
      </div>

      {history.length > 0 && (
        <div className="border-t border-line pt-5">
          <h3 className="sf-eyebrow mb-3">Status history</h3>

          <ol className="space-y-3">
            {history.map((entry, index) => (
              <li key={`${entry.status}-${entry.at}-${index}`} className="flex items-start gap-3 text-sm">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-ink">{entry.statusLabel}</p>
                  <p className="mt-0.5 text-xs text-ink-faint">{formatDateTime(entry.at)}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}