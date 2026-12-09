import {
  courierState,
  isDirectDelivery,
  needsAttention,
  salesChannelLabel,
  statusColor,
  statusLabel,
} from '../../config/orderStatus.js';

const idOf = (v) => (v == null ? null : String(v._id ?? v));
const person = (u) => (u && u.name ? { id: String(u._id), name: u.name } : null);

/** One row of the admin orders table. */
export function presentOrderRow(o) {
  const items = o.items ?? [];
  return {
    id: String(o._id),
    orderNumber: o.orderNumber,
    customerName: o.customerName,
    customerPhone: o.customerPhone ?? null,
    city: o.city ?? null,
    subtotal: o.subtotal,
    shippingCost: o.shippingCost,
    total: o.total,
    status: o.status,
    statusLabel: statusLabel(o.status),
    statusColor: statusColor(o.status),
    paymentStatus: o.paymentStatus,
    paymentMethod: o.paymentMethod ?? null,
    courier: o.courier ?? null,
    courierState: courierState(o),
    courierStatus: o.courierStatus ?? null,
    consignmentId: o.consignmentId ?? null,
    deliveryMethod: o.deliveryMethod ?? null,
    isDirectDelivery: isDirectDelivery(o),
    isFlagged: Boolean(o.isFlagged),
    flagReasons: o.flagReasons ?? [],
    fraudStatus: o.fraudStatus ?? null,
    fraudScore: o.fraudScore ?? null,
    salesChannel: o.salesChannel,
    salesChannelLabel: salesChannelLabel(o.salesChannel),
    trafficSource: o.trafficSource ?? null,
    needsAttention: needsAttention(o),
    holdReason: o.holdReason ?? null,
    shipAfter: o.shipAfter ?? null,
    confirmedAt: o.confirmedAt ?? null,
    confirmedBy: person(o.confirmedBy),
    items: items.map((i) => ({ productName: i.productName, variantName: i.variantName ?? null, quantity: i.quantity })),
    itemsCount: items.reduce((sum, i) => sum + i.quantity, 0),
    createdAt: o.createdAt,
  };
}

export const presentNote = (n) => ({
  id: String(n._id),
  body: n.body,
  user: person(n.user),
  createdAt: n.createdAt,
});

export const presentHistory = (h) => ({
  id: String(h._id),
  status: h.status,
  statusLabel: statusLabel(h.status),
  note: h.note ?? null,
  user: person(h.user),
  createdAt: h.createdAt,
});

/** Full order for the admin order page. */
export function presentOrderDetail(o, { notes = [], history = [], trackingEvents = [] } = {}) {
  return {
    ...presentOrderRow(o),
    userId: idOf(o.user),
    customerEmail: o.customerEmail ?? null,
    shippingAddress: o.shippingAddress ?? null,
    postalCode: o.postalCode ?? null,
    customerNote: o.notes ?? null,
    discount: o.discount ?? 0,
    couponCode: o.couponCode ?? null,
    weightKg: o.weightKg ?? 0,
    shippingZone: o.shippingZone?.name ? { id: String(o.shippingZone._id), name: o.shippingZone.name } : null,
    cancelReason: o.cancelReason ?? null,
    previousStatus: o.previousStatus ?? null,
    items: (o.items ?? []).map((i) => ({
      id: String(i._id),
      productId: idOf(i.product),
      variantId: idOf(i.variantId),
      productName: i.productName,
      variantName: i.variantName ?? null,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      subtotal: i.subtotal,
    })),
    delivery: {
      method: o.deliveryMethod ?? null,
      courier: o.courier ?? null,
      consignmentId: o.consignmentId ?? null,
      courierStatus: o.courierStatus ?? null,
      trackingNumber: o.trackingNumber ?? null,
      trackingUrl: o.trackingUrl ?? null,
      deliveryFee: o.courierDeliveryFee ?? null,
      codFee: o.courierCodFee ?? null,
      collectedAmount: o.courierCollectedAmount ?? null,
      payoutStatus: o.courierPayoutStatus ?? null,
      invoiceId: o.courierInvoiceId ?? null,
      paidAt: o.courierPaidAt ?? null,
    },
    fraud: {
      status: o.fraudStatus ?? null,
      score: o.fraudScore ?? null,
      data: o.fraudData ?? null,
      checkedAt: o.fraudCheckedAt ?? null,
      steadfast: {
        data: o.steadfastCheckData ?? null,
        error: o.steadfastCheckError ?? null,
        checkedAt: o.steadfastCheckedAt ?? null,
      },
    },
    attribution: {
      trafficSource: o.trafficSource ?? null,
      utmSource: o.utmSource ?? null,
      utmMedium: o.utmMedium ?? null,
      utmCampaign: o.utmCampaign ?? null,
      utmTerm: o.utmTerm ?? null,
      utmContent: o.utmContent ?? null,
      referrerHost: o.referrerHost ?? null,
      landingUrl: o.landingUrl ?? null,
      lastTouchSource: o.lastTouchSource ?? null,
      purchaseEventSentAt: o.fbPurchaseSentAt ?? null,
    },
    confirmation: { by: person(o.confirmedBy), at: o.confirmedAt ?? null, from: o.confirmedFrom ?? null },
    callConfirmedAt: o.callConfirmedAt ?? null,
    addressVerifiedAt: o.addressVerifiedAt ?? null,
    warehouseNote: o.warehouseNote ?? null,
    ipAddress: o.ipAddress ?? null,
    notes: notes.map(presentNote),
    history: history.map(presentHistory),
    trackingEvents: trackingEvents.map((e) => ({
      id: String(e._id),
      message: e.message,
      status: e.derivedStatus ?? null,
      statusLabel: e.derivedStatus ? statusLabel(e.derivedStatus) : null,
      isRiderNote: /^rider note/i.test(String(e.message ?? '')),
      eventAt: e.eventAt ?? null,
    })),
    metaPurchase: { sentAt: o.fbPurchaseSentAt ?? null, confirmedBy: person(o.purchaseConfirmedBy) },
    updatedAt: o.updatedAt,
  };
}
