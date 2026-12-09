import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import Tag from '@/components/ui/Tag';
import { CALL_STATUS_BY_VALUE, sourceLabel } from '@/config/incomplete';
import { formatDateTime, formatMoney, formatNumber } from '@/lib/format';

function Row({ label, children }) {
  return (
    <div className="flex gap-3 py-1.5 text-sm">
      <dt className="w-28 shrink-0 text-xs font-semibold text-slate-500">{label}</dt>
      <dd className="min-w-0 flex-1 break-words text-slate-800">{children || <span className="text-slate-300">—</span>}</dd>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section>
      <h3 className="mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">{title}</h3>
      {children}
    </section>
  );
}

const money = (value) => (value != null ? formatMoney(value) : null);

/** Read-only view of one lead. Mount it only while open. */
export default function IncompleteDetailModal({ order, onClose }) {
  const status = CALL_STATUS_BY_VALUE[order.callStatus.key];
  const updated = order.callStatusUpdatedAt
    ? `${formatDateTime(order.callStatusUpdatedAt)}${order.callStatusUpdatedBy ? ` by ${order.callStatusUpdatedBy}` : ''}`
    : null;

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={order.name}
      description={`Last activity ${formatDateTime(order.lastActivityAt)}`}
      footer={
        <Button variant="secondary" size="sm" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="space-y-5">
        <Section title="Contact">
          <dl>
            <Row label="Phone">
              <a href={`tel:${order.phone}`} className="font-mono hover:text-primary-600">
                {order.phone}
              </a>
            </Row>
            <Row label="Email">{order.email}</Row>
            <Row label="Status">
              <span className="inline-flex flex-wrap items-center gap-1.5">
                <Tag color={status?.color ?? 'gray'}>{status?.label ?? order.callStatus.label}</Tag>
                {order.status === 'abandoned' && <Tag color="slate">Abandoned</Tag>}
              </span>
            </Row>
            <Row label="Status changed">{updated}</Row>
            <Row label="Attempts">{formatNumber(order.attempts)}</Row>
          </dl>
        </Section>

        <Section title="Delivery">
          <dl>
            <Row label="Address">{order.address}</Row>
            <Row label="City">{order.city}</Row>
            <Row label="Postal code">{order.postalCode}</Row>
            <Row label="Shipping zone">{order.zone?.name}</Row>
          </dl>
        </Section>

        <Section title="Cart">
          {order.items.length === 0 ? (
            <p className="text-sm text-slate-400">No items were saved for this lead.</p>
          ) : (
            <div className="overflow-x-auto rounded-md border border-slate-200">
              <table className="w-full min-w-[420px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-3 py-1.5">Product</th>
                    <th className="px-3 py-1.5 text-right">Qty</th>
                    <th className="px-3 py-1.5 text-right">Price</th>
                    <th className="px-3 py-1.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {order.items.map((item, index) => {
                    const price = Number(item.price) || 0;
                    const quantity = Number(item.quantity) || 1;

                    return (
                      <tr key={`${item.productId ?? 'item'}-${index}`}>
                        <td className="px-3 py-1.5">
                          <span className="font-medium text-slate-900">{item.name}</span>
                          {item.variant && <span className="block text-[11px] text-slate-400">{item.variant}</span>}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums">{quantity}</td>
                        <td className="px-3 py-1.5 text-right tabular-nums">{formatMoney(price)}</td>
                        <td className="px-3 py-1.5 text-right font-semibold tabular-nums">{formatMoney(price * quantity)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <dl className="mt-2">
            <Row label="Subtotal">{money(order.subtotal)}</Row>
            <Row label="Shipping">{money(order.shippingCost)}</Row>
            {order.discount > 0 && <Row label="Discount">−{formatMoney(order.discount)}</Row>}
            <Row label="Total">
              <span className="font-bold">{money(order.total)}</span>
            </Row>
          </dl>
        </Section>

        <Section title="Origin">
          <dl>
            <Row label="Source">{sourceLabel(order.source)}</Row>
            <Row label="Landing page">{order.landingSlug}</Row>
            <Row label="Traffic">{order.trafficSourceLabel}</Row>
            <Row label="Failure reason">{order.failedReason}</Row>
            <Row label="Started">{formatDateTime(order.createdAt)}</Row>
          </dl>
        </Section>
      </div>
    </Modal>
  );
}