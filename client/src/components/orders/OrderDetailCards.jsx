import { ExternalLink, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { PaymentBadge } from '@/components/orders/OrderBadges';
import { Card, CardHeader } from '@/components/ui/Card';
import { methodName, channelName } from '@/config/orders';
import { formatDateTime, formatMoney, titleCase } from '@/lib/format';

/** A label / value row. Rows with an empty value are not rendered. */
function Row({ label, children }) {
  if (children === null || children === undefined || children === '' || children === false) return null;

  return (
    <div className="flex items-start justify-between gap-4 py-2 text-sm">
      <dt className="shrink-0 text-slate-500">{label}</dt>
      <dd className="min-w-0 break-words text-right font-medium text-slate-900">{children}</dd>
    </div>
  );
}

const List = ({ children }) => <dl className="divide-y divide-slate-100 px-5 pb-3 pt-2">{children}</dl>;

/* ------------------------------------------- items ------------------------------------------- */

export function ItemsCard({ order }) {
  const totals = [
    { label: 'Subtotal', value: formatMoney(order.subtotal) },
    { label: 'Shipping', value: formatMoney(order.shippingCost) },
    ...(order.discount > 0
      ? [{ label: order.couponCode ? `Discount (${order.couponCode})` : 'Discount', value: `− ${formatMoney(order.discount)}` }]
      : []),
  ];

  return (
    <Card className="overflow-hidden">
      <CardHeader title="Items" subtitle={`${order.itemsCount} ${order.itemsCount === 1 ? 'unit' : 'units'}`} />

      <div className="mt-3 overflow-x-auto">
        <table className="min-w-full text-left">
          <thead className="border-y border-slate-100 bg-slate-50/70">
            <tr>
              {['Product', 'Price', 'Qty', 'Subtotal'].map((header, index) => (
                <th
                  key={header}
                  scope="col"
                  className={`px-5 py-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 ${index > 0 ? 'text-right' : ''}`}
                >
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {order.items.map((item) => (
              <tr key={item.id}>
                <td className="px-5 py-3.5">
                  <p className="text-sm font-semibold text-slate-900">{item.productName}</p>
                  {item.variantName && <p className="text-xs text-slate-500">{item.variantName}</p>}
                </td>
                <td className="whitespace-nowrap px-5 py-3.5 text-right text-sm text-slate-700">{formatMoney(item.unitPrice)}</td>
                <td className="px-5 py-3.5 text-right text-sm text-slate-700">{item.quantity}</td>
                <td className="whitespace-nowrap px-5 py-3.5 text-right text-sm font-semibold text-slate-900">{formatMoney(item.subtotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <dl className="ml-auto w-full max-w-xs space-y-1.5 px-5 py-4 text-sm">
        {totals.map(({ label, value }) => (
          <div key={label} className="flex justify-between text-slate-600">
            <dt>{label}</dt>
            <dd className="font-medium text-slate-800">{value}</dd>
          </div>
        ))}
        <div className="flex justify-between border-t border-slate-200 pt-2.5 text-base font-bold text-slate-900">
          <dt>Total</dt>
          <dd className="text-primary-600">{formatMoney(order.total)}</dd>
        </div>
        {order.weightKg > 0 && (
          <div className="flex justify-between text-xs text-slate-400">
            <dt>Weight</dt>
            <dd>{order.weightKg} kg</dd>
          </div>
        )}
      </dl>
    </Card>
  );
}

/* ------------------------------------------ customer ------------------------------------------ */

export function CustomerCard({ order }) {
  const { can } = useAuth();
  const profileLink =
    order.userId && can('customers.view') ? (
      <Link
        to={`/customers/${order.userId}`}
        className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 transition hover:text-primary-700"
      >
        <UserRound className="size-3.5" aria-hidden="true" />
        View profile
      </Link>
    ) : null;

  return (
    <Card>
      <CardHeader title="Customer" action={profileLink} />
      <List>
        <Row label="Name">{order.customerName}</Row>
        <Row label="Phone">
          {order.customerPhone ? (
            <a href={`tel:${order.customerPhone}`} className="text-primary-600 hover:text-primary-700">
              {order.customerPhone}
            </a>
          ) : null}
        </Row>
        <Row label="Email">{order.customerEmail}</Row>
        <Row label="Address">{order.shippingAddress}</Row>
        <Row label="City">{order.city}</Row>
        <Row label="Postal code">{order.postalCode}</Row>
        <Row label="Zone">{order.shippingZone?.name}</Row>
        <Row label="Customer note">{order.customerNote}</Row>
      </List>
    </Card>
  );
}

/* ------------------------------------------- payment ------------------------------------------- */

export function PaymentCard({ order }) {
  return (
    <Card>
      <CardHeader title="Payment" />
      <List>
        <Row label="Method">{methodName(order.paymentMethod)}</Row>
        <Row label="Status">
          <PaymentBadge status={order.paymentStatus} />
        </Row>
        <Row label="Channel">{channelName(order.salesChannel)}</Row>
      </List>
    </Card>
  );
}

/* ------------------------------------------- delivery ------------------------------------------- */

export function DeliveryCard({ order }) {
  const { delivery } = order;
  const hasCourier = Boolean(delivery.courier);

  return (
    <Card>
      <CardHeader title="Delivery" />

      {!hasCourier && !order.isDirectDelivery ? (
        <p className="px-5 pb-5 pt-3 text-sm text-slate-500">
          No courier booked yet.
        </p>
      ) : (
        <List>
          <Row label="Method">{order.isDirectDelivery ? 'Direct delivery' : titleCase(delivery.courier)}</Row>
          <Row label="Consignment">{delivery.consignmentId}</Row>
          <Row label="Courier status">{delivery.courierStatus ? titleCase(delivery.courierStatus) : null}</Row>
          <Row label="Tracking no.">{delivery.trackingNumber}</Row>
          <Row label="Tracking">
            {delivery.trackingUrl ? (
              <a
                href={delivery.trackingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-primary-600 hover:text-primary-700"
              >
                Open <ExternalLink className="size-3.5" aria-hidden="true" />
              </a>
            ) : null}
          </Row>
          <Row label="Delivery fee">{delivery.deliveryFee != null ? formatMoney(delivery.deliveryFee) : null}</Row>
          <Row label="COD fee">{delivery.codFee != null ? formatMoney(delivery.codFee) : null}</Row>
          <Row label="Collected">{delivery.collectedAmount != null ? formatMoney(delivery.collectedAmount) : null}</Row>
          <Row label="Payout">{delivery.payoutStatus ? titleCase(delivery.payoutStatus) : null}</Row>
          <Row label="Payout ref">{delivery.invoiceId}</Row>
          <Row label="Paid at">{delivery.paidAt ? formatDateTime(delivery.paidAt) : null}</Row>
        </List>
      )}
    </Card>
  );
}

/* --------------------------------------------- fraud --------------------------------------------- */

const scalarEntries = (data) =>
  data && typeof data === 'object' && !Array.isArray(data)
    ? Object.entries(data)
        .filter(([, value]) => ['string', 'number', 'boolean'].includes(typeof value))
        .slice(0, 8)
    : [];

export function FraudCard({ order }) {
  const { fraud } = order;
  const steadfast = scalarEntries(fraud.steadfast.data);
  const nothing = !order.isFlagged && !fraud.status && !fraud.checkedAt && steadfast.length === 0 && !fraud.steadfast.error;

  return (
    <Card>
      <CardHeader title="Fraud & risk" />

      {nothing ? (
        <p className="px-5 pb-5 pt-3 text-sm text-slate-500">No fraud checks recorded for this order.</p>
      ) : (
        <>
          {order.isFlagged && (
            <div className="mx-5 mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-800">
              <p className="font-semibold">This order is flagged for review.</p>
              {order.flagReasons.length > 0 && <p className="mt-0.5">{order.flagReasons.join(' · ')}</p>}
            </div>
          )}

          <List>
            <Row label="Status">{fraud.status ? titleCase(fraud.status) : null}</Row>
            <Row label="Score">{fraud.score}</Row>
            <Row label="Checked">{fraud.checkedAt ? formatDateTime(fraud.checkedAt) : null}</Row>
          </List>

          {(steadfast.length > 0 || fraud.steadfast.error) && (
            <div className="border-t border-slate-100 px-5 pb-4 pt-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Steadfast history</p>
              {fraud.steadfast.error ? (
                <p className="mt-1.5 text-xs text-amber-700">{fraud.steadfast.error}</p>
              ) : (
                <dl className="mt-1 divide-y divide-slate-100">
                  {steadfast.map(([key, value]) => (
                    <Row key={key} label={titleCase(key)}>
                      {String(value)}
                    </Row>
                  ))}
                </dl>
              )}
              {fraud.steadfast.checkedAt && <p className="mt-2 text-[11px] text-slate-400">Checked {formatDateTime(fraud.steadfast.checkedAt)}</p>}
            </div>
          )}
        </>
      )}
    </Card>
  );
}

/* --------------------------------------------- source --------------------------------------------- */

export function SourceCard({ order }) {
  const a = order.attribution;
  const nothing = !a.trafficSource && !a.utmCampaign && !a.referrerHost && !a.landingUrl;

  return (
    <Card>
      <CardHeader title="Order source" />

      {nothing ? (
        <p className="px-5 pb-5 pt-3 text-sm text-slate-500">No attribution data for this order.</p>
      ) : (
        <List>
          <Row label="Source">{a.trafficSource ? titleCase(a.trafficSource) : null}</Row>
          <Row label="Campaign">{a.utmCampaign}</Row>
          <Row label="Ad set">{a.utmTerm}</Row>
          <Row label="Ad">{a.utmContent}</Row>
          <Row label="UTM source">{a.utmSource}</Row>
          <Row label="UTM medium">{a.utmMedium}</Row>
          <Row label="Referrer">{a.referrerHost}</Row>
          <Row label="Last touch">{a.lastTouchSource ? titleCase(a.lastTouchSource) : null}</Row>
          <Row label="Landing page">
            {a.landingUrl ? (
              <a href={a.landingUrl} target="_blank" rel="noopener noreferrer" className="break-all text-primary-600 hover:text-primary-700">
                {a.landingUrl.replace(/^https?:\/\//, '')}
              </a>
            ) : null}
          </Row>
          <Row label="Purchase event">{a.purchaseEventSentAt ? `Sent ${formatDateTime(a.purchaseEventSentAt)}` : 'Not sent'}</Row>
        </List>
      )}
    </Card>
  );
}

/* ----------------------------------------- confirmation ----------------------------------------- */

export function ConfirmationCard({ order }) {
  const { confirmation } = order;

  return (
    <Card>
      <CardHeader title="Confirmation" />
      {confirmation.at ? (
        <List>
          <Row label="Confirmed by">{confirmation.by?.name ?? 'Unknown'}</Row>
          <Row label="When">{formatDateTime(confirmation.at)}</Row>
          <Row label="Moved from">{confirmation.from ? titleCase(confirmation.from) : null}</Row>
          <Row label="Call confirmed">{order.callConfirmedAt ? formatDateTime(order.callConfirmedAt) : null}</Row>
          <Row label="Address verified">{order.addressVerifiedAt ? formatDateTime(order.addressVerifiedAt) : null}</Row>
          <Row label="Warehouse note">{order.warehouseNote}</Row>
        </List>
      ) : (
        <p className="px-5 pb-5 pt-3 text-sm text-slate-500">Not confirmed yet. The first move into Processing records who confirmed it.</p>
      )}
    </Card>
  );
}