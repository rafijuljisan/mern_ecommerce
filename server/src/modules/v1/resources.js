import { needsAttention, salesChannelLabel, statusColor, statusLabel } from '../../config/orderStatus.js';
import { canRequestReturn, isSteadfastParcel } from '../../config/courier.js';
import { CALL_STATUSES } from '../../config/incompleteOrder.js';
import { imageUrls } from '../../services/imageService.js';
import { sourceLabel } from '../../services/trafficSource.js';

/** Orders whose items can still be edited (OrderController::EDITABLE_ITEM_STATUSES). */
export const EDITABLE_ITEM_STATUSES = ['pending', 'scheduled', 'on_hold', 'processing'];

const iso = (d) => (d ? new Date(d).toISOString() : null);
const float = (v) => (v === null || v === undefined ? null : Number(v));
const orderNumberOf = (o) => o.orderNumber ?? String(o.numericId).padStart(6, '0');

/** OrderListResource */
export function orderListResource(o, { latestTracking = null } = {}) {
  return {
    id: o.numericId,
    order_number: orderNumberOf(o),
    customer_name: o.customerName,
    customer_phone: o.customerPhone ?? null,
    total: Number(o.total),
    status: o.status,
    status_label: statusLabel(o.status),
    status_color: statusColor(o.status),
    cancel_reason: o.status === 'cancelled' ? o.cancelReason ?? null : null,
    payment_status: o.paymentStatus,
    payment_method: o.paymentMethod ?? null,
    sales_channel: salesChannelLabel(o.salesChannel),
    traffic_source: o.trafficSource ?? null,
    traffic_source_label: sourceLabel(o.trafficSource),
    utm_campaign: o.utmCampaign ?? null,
    courier: o.courier ?? null,
    consignment_id: o.consignmentId ?? null,
    courier_status: o.courierStatus ?? null,
    latest_tracking: latestTracking,
    is_flagged: Boolean(o.isFlagged),
    needs_attention: needsAttention(o),
    items_count: (o.items ?? []).length,
    created_at: iso(o.createdAt),
  };
}

/** OrderItemResource */
export function orderItemResource(item, product) {
  const primary =
    [...(product?.images ?? [])].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)).find((i) => i.isPrimary) ?? product?.images?.[0];
  return {
    id: item.numericId ?? null,
    product_id: product?.numericId ?? null,
    product_name: item.productName,
    variant_name: item.variantName ?? null,
    quantity: item.quantity,
    unit_price: Number(item.unitPrice),
    subtotal: Number(item.subtotal),
    weight_grams: product?.weightGrams ?? null,
    image_url: imageUrls(primary?.file)?.thumb ?? null,
  };
}

const trackingEventResource = (e) => ({
  message: e.message,
  status: e.derivedStatus ?? null,
  event_at: iso(e.eventAt),
  is_rider_note: String(e.message ?? '').toLowerCase().startsWith('rider note'),
});

/**
 * OrderResource (the order detail screen).
 * ctx: { user, products: Map(_id->product), notes, history, customerHistory, trackingEvents, canViewNotes, canAddNotes }
 */
export function orderResource(o, ctx) {
  const { user, products, notes = [], history = [], customerHistory = null, trackingEvents = [], returnRequest = null, canViewNotes, canAddNotes } = ctx;

  const events = [...trackingEvents].sort((a, b) => new Date(a.eventAt) - new Date(b.eventAt));
  const latest = events.at(-1) ?? null;

  const sf = o.steadfastCheckData && typeof o.steadfastCheckData === 'object' && !Array.isArray(o.steadfastCheckData) ? o.steadfastCheckData : {};
  const sfChecked = Boolean(o.steadfastCheckedAt) && Object.keys(sf).length > 0;
  const scalarText = (v) => (v === undefined || v === null ? null : String(v));

  const resource = {
    id: o.numericId,
    order_number: orderNumberOf(o),
    status: o.status,
    status_label: statusLabel(o.status),
    cancel_reason: o.status === 'cancelled' ? o.cancelReason ?? null : null,
    payment_status: o.paymentStatus,
    payment_method: o.paymentMethod ?? null,
    sales_channel: salesChannelLabel(o.salesChannel),

    source: {
      key: o.trafficSource ?? null,
      label: sourceLabel(o.trafficSource),
      campaign: o.utmCampaign ?? null,
      ad_set: o.utmTerm ?? null,
      ad: o.utmContent ?? null,
      campaign_id: o.utmId ?? null,
      utm_source: o.utmSource ?? null,
      utm_medium: o.utmMedium ?? null,
      referrer_host: o.referrerHost ?? null,
      last_touch_source: o.lastTouchSource ?? null,
      last_touch_label: o.lastTouchSource ? sourceLabel(o.lastTouchSource) : null,
      landing_url: o.landingUrl ?? null,
      has_facebook_click: Boolean(o.fbclid || o.fbc),
      has_tiktok_click: Boolean(o.ttclid),
      has_google_click: Boolean(o.gclid),
    },
    is_flagged: Boolean(o.isFlagged),
    flag_reasons: o.flagReasons ?? [],

    customer: {
      name: o.customerName,
      email: o.customerEmail ?? null,
      phone: o.customerPhone ?? null,
      address: o.shippingAddress ?? null,
      city: o.city ?? null,
      postal: o.postalCode ?? null,
    },

    totals: {
      subtotal: Number(o.subtotal),
      shipping_cost: Number(o.shippingCost),
      total: Number(o.total),
      // Same derivation as the web admin: subtotal + shipping - total.
      discount: Math.max(0, Number(o.subtotal) + Number(o.shippingCost) - Number(o.total)),
    },

    weight_kg: float(o.weightKg),

    shipping_zone: o.shippingZone?.name ? { id: o.shippingZone.numericId ?? null, name: o.shippingZone.name } : null,

    courier: {
      name: o.courier ?? null,
      consignment_id: o.consignmentId ?? null,
      tracking_number: o.trackingNumber ?? null,
      tracking_url: o.trackingUrl ?? null,
      status: o.courierStatus ?? null,
      delivery_fee: float(o.courierDeliveryFee),
      cod_fee: float(o.courierCodFee),
      collected_amount: float(o.courierCollectedAmount),
      payout_status: o.courierPayoutStatus ?? null,
      payout_ref: o.courierInvoiceId ?? null,
      paid_at: iso(o.courierPaidAt),
      latest_tracking: latest ? trackingEventResource(latest) : null,
      tracking_events: [...events].reverse().map((e) => ({
        id: e.numericId ?? null,
        message: e.message,
        status: e.derivedStatus ?? null,
        status_label: e.derivedStatus ? statusLabel(e.derivedStatus) : null,
        is_rider_note: String(e.message ?? '').toLowerCase().startsWith('rider note'),
        event_at: iso(e.eventAt),
      })),
    },

    fraud: {
      status: o.fraudStatus ?? null,
      score: float(o.fraudScore),
      checked_at: iso(o.fraudCheckedAt),
      raw: o.fraudData ?? null,
    },

    is_direct_delivery: o.deliveryMethod === 'direct',
    ip_address: o.ipAddress ?? null,

    // Same rules as the web order page's Return Request card.
    return_request: {
      is_steadfast: isSteadfastParcel(o),
      can_request: returnRequest === null && Boolean(user.can('orders.edit')) && canRequestReturn(o),
      request: returnRequest
        ? {
            id: returnRequest.id ?? null,
            status: String(returnRequest.status ?? '').toLowerCase(),
            reason: returnRequest.reason ?? null,
            created_at: returnRequest.created_at ?? null,
          }
        : null,
    },

    can_edit_items: Boolean(user.can('orders.edit')) && !o.courier && EDITABLE_ITEM_STATUSES.includes(o.status),

    steadfast_history: {
      checked: sfChecked,
      checked_at: iso(o.steadfastCheckedAt),
      error: o.steadfastCheckError ?? null,
      delivery_ratio: sf.delivery_ratio !== undefined ? Number(sf.delivery_ratio) : null,
      cancellation_ratio: sf.cancellation_ratio !== undefined ? Number(sf.cancellation_ratio) : null,
      return_ratio: sf.return_ratio !== undefined ? Number(sf.return_ratio) : null,
      total_reports: Number(sf.total_reports ?? 0),
      has_doubtful_reports: Array.isArray(sf.doubtful_reports) ? sf.doubtful_reports.length > 0 : Boolean(sf.doubtful_reports),
      fraud_categories: (Array.isArray(sf.fraud_categories) ? sf.fraud_categories : []).map((c) =>
        ['string', 'number', 'boolean'].includes(typeof c) ? String(c) : JSON.stringify(c)
      ),
      level: scalarText(sf.level),
      score: scalarText(sf.score),
      volume_range: scalarText(sf.volume_range),
      volume_band: scalarText(sf.volume_band),
    },

    meta_purchase: {
      sent_at: iso(o.fbPurchaseSentAt),
      confirmed_by: o.purchaseConfirmedBy?.name ?? null,
    },

    notes_permissions: { can_view: canViewNotes, can_add: canAddNotes },

    items: (o.items ?? []).map((item) => orderItemResource(item, item.product ? products.get(String(item.product)) : null)),

    status_history: [...history]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((h) => ({ status: h.status, note: h.note ?? null, created_at: iso(h.createdAt) })),

    notes: o.notes ?? null,
    ship_after: iso(o.shipAfter),
    hold_reason: o.holdReason ?? null,
    created_at: iso(o.createdAt),
  };

  // Laravel's $this->when(...): the key only exists when the condition holds.
  if (o.customerPhone && customerHistory) resource.customer_history = customerHistory;
  if (canViewNotes) {
    resource.internal_notes = notes.map((n) => ({
      id: n.numericId ?? null,
      body: n.body,
      user_name: n.user?.name ?? null,
      is_mine: Boolean(n.user && String(n.user._id) === String(user._id)),
      created_at: iso(n.createdAt),
    }));
  }

  return resource;
}

/** NotificationResource: one entry of the admin bell (every notification type shares the same table). */
export function notificationResource(n) {
  const data = n.data && typeof n.data === 'object' && !Array.isArray(n.data) ? n.data : {};
  const int = (v) => (v === undefined || v === null ? null : parseInt(v, 10) || 0);

  return {
    id: n.uuid ?? String(n._id),
    type: data.type ?? 'general',
    message: data.message ?? 'Notification',
    excerpt: data.excerpt ?? null,
    order_id: int(data.order_id),
    conversation_id: int(data.conversation_id),
    order_number: data.order_number ?? null,
    customer_name: data.customer_name ?? null,
    total: float(data.total),
    is_read: n.readAt !== null && n.readAt !== undefined,
    read_at: iso(n.readAt),
    created_at: iso(n.createdAt),
  };
}

/** IncompleteOrderResource. productIds: Map(_id string -> integer id) for the cart snapshot. */
export function incompleteOrderResource(io, productIds = new Map()) {
  const callStatus = io.callStatus ?? 'not_called';
  const meta = CALL_STATUSES[callStatus] ?? CALL_STATUSES.not_called;
  const hasTotals = io.subtotal != null && io.total != null;

  const productId = (raw) => {
    if (raw === null || raw === undefined || raw === '') return null;
    if (typeof raw === 'number') return raw;
    return productIds.get(String(raw)) ?? null;
  };

  return {
    id: io.numericId,
    name: io.name,
    phone: io.phone,
    email: io.email ?? null,
    source: io.source,
    traffic_source: io.trafficSource ?? null,
    traffic_source_label: sourceLabel(io.trafficSource),
    utm_campaign: io.utmCampaign ?? null,
    total: io.total != null ? Number(io.total) : null,
    shipping_address: io.shippingAddress ?? null,
    city: io.city ?? null,
    postal_code: io.postalCode ?? null,
    shipping_zone_id: io.shippingZone?.numericId ?? null,
    shipping_zone_name: io.shippingZone?.name ?? null,
    subtotal: io.subtotal != null ? Number(io.subtotal) : null,
    shipping_cost: io.shippingCost != null ? Number(io.shippingCost) : null,
    // Coupon discount inferred from the recorded totals (same as the web confirm modal).
    discount: hasTotals ? Math.max(0, Math.round((Number(io.subtotal) + Number(io.shippingCost ?? 0) - Number(io.total)) * 100) / 100) : 0,
    items: (io.cartSnapshot ?? [])
      .filter((i) => i && typeof i === 'object')
      .map((i) => ({
        product_id: productId(i.productId ?? i.product_id),
        name: String(i.name ?? 'Unknown product'),
        variant: i.variant !== undefined && i.variant !== null && i.variant !== '' && typeof i.variant !== 'object' ? String(i.variant) : null,
        price: Number(i.price ?? 0),
        quantity: Math.max(1, parseInt(i.quantity ?? 1, 10) || 1),
      })),
    failed_reason: io.failedReason ?? null,
    attempts: Number(io.attempts ?? 0),
    call_status: callStatus,
    call_status_label: meta.label,
    call_status_color: meta.color,
    call_status_updated_at: iso(io.callStatusUpdatedAt),
    last_activity_at: iso(io.lastActivityAt),
  };
}
