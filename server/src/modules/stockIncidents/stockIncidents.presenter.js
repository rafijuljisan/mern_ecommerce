import { INCIDENT_TYPES, isClaimable, typeLabel } from '../../config/incidentTypes.js';
import { round2 } from '../../utils/money.js';
import { toDay } from './stockIncidents.dates.js';

const idOf = (value) => (value ? String(value) : null);

/** One incident for the admin list. Accepts a lean row or a Mongoose document. */
export function presentIncident(source) {
  const row = typeof source.toObject === 'function' ? source.toObject() : source;
  const claimAmount = Number(row.claimAmount ?? 0);
  const claimReceived = Number(row.claimReceived ?? 0);

  return {
    id: String(row._id),
    number: row.number,
    type: row.type,
    typeLabel: typeLabel(row.type),
    kind: INCIDENT_TYPES[row.type]?.kind ?? null,
    incidentDate: toDay(row.incidentDate),
    status: row.status,

    productId: idOf(row.product),
    variantId: idOf(row.variantId),
    productName: row.productName,
    variantName: row.variantName ?? null,
    quantity: row.quantity,
    stockAdjusted: Boolean(row.stockAdjusted),

    orderId: idOf(row.order),
    orderNumber: row.orderNumber ?? null,
    courier: row.courier ?? null,
    recipientName: row.recipientName ?? null,
    reason: row.reason ?? null,
    note: row.note ?? null,

    claim: {
      status: row.claimStatus ?? 'none',
      amount: claimAmount,
      received: claimReceived,
      outstanding: Math.max(0, round2(claimAmount - claimReceived)),
      claimable: isClaimable(row),
      payments: (row.claimPayments ?? []).map((payment) => ({
        amount: payment.amount,
        paidOn: toDay(payment.paidOn),
        reference: payment.reference ?? null,
        recordedAt: payment.recordedAt,
      })),
    },

    reversedAt: row.reversedAt ?? null,
    reverseReason: row.reverseReason ?? null,
    createdAt: row.createdAt,
  };
}