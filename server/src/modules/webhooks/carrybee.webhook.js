import crypto from 'node:crypto';
import { resolveCarrybeeStatus } from '../../config/orderStatus.js';
import { Order } from '../../models/Order.js';
import { logHistory, markPaidByCourierPayout, recordTrackingEvent, updateOrderWithTransition } from '../../services/courierSync.js';
import { getSetting } from '../../services/settingsService.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { round2 } from '../../utils/money.js';
import { isNumeric } from '../../utils/numeric.js';
import { safeEqual } from '../../utils/safeEqual.js';
import { formatMoney, limitText } from '../../utils/text.js';

/** Port of CarrybeeWebhookController. */

/** Events that carry data but are not delivery states: they must not be written to courier_status. */
const NON_STATUS_EVENTS = ['order.created', 'order.updated', 'order.paid'];
/** Events that only carry fees; too noisy for the tracking timeline. */
const NO_TIMELINE_EVENTS = ['order.created', 'order.updated'];

const EVENT_LABELS = {
  'order.pickup-requested': 'Pickup requested',
  'order.assigned-for-pickup': 'Assigned for pickup',
  'order.picked': 'Picked up from store',
  'order.pickup-failed': 'Pickup failed',
  'order.pickup-cancelled': 'Pickup cancelled',
  'order.at-the-sorting-hub': 'At the sorting hub',
  'order.on-the-way-to-central-warehouse': 'On the way to central warehouse',
  'order.at-central-warehouse': 'At central warehouse',
  'order.in-transit': 'In transit',
  'order.received-at-last-mile-hub': 'Received at last-mile hub',
  'order.assigned-for-delivery': 'Assigned for delivery',
  'order.delivery-on-hold': 'Delivery on hold',
  'order.delivered': 'Delivered',
  'order.partial-delivery': 'Partially delivered',
  'order.delivery-failed': 'Delivery failed',
  'order.returned': 'Return started',
  'order.paid-return': 'Paid return',
  'order.exchange': 'Exchange',
  'order.paid': 'Payout paid',
  'order.returned-at-sorting': 'Returned parcel at sorting hub',
  'order.returned-in-transit': 'Returned parcel in transit',
  'order.returned-to-merchant': 'Returned to merchant',
};

const eventTime = (payload) => {
  const date = payload.timestamptz ? new Date(payload.timestamptz) : new Date();
  return Number.isNaN(date.getTime()) ? new Date() : date;
};

const scalar = (v) => ['string', 'number', 'boolean'].includes(typeof v);

/** One readable timeline line: label plus any rider / attempt / reason / money details. */
function timelineMessage(event, payload) {
  const label = EVENT_LABELS[event] ?? (() => {
    const text = event.replaceAll('order.', '').replaceAll('-', ' ');
    return text.charAt(0).toUpperCase() + text.slice(1);
  })();

  const details = [];
  if (payload.agent_name) details.push(`Rider: ${payload.agent_name}${payload.agent_phone ? ` (${payload.agent_phone})` : ''}`);
  if (payload.attempt !== undefined && payload.attempt !== null && isNumeric(payload.attempt)) details.push(`Attempt ${parseInt(payload.attempt, 10)}`);
  if (payload.reason && scalar(payload.reason)) details.push(`Reason: ${payload.reason}`);
  if (payload.remarks && scalar(payload.remarks)) details.push(`Remarks: ${payload.remarks}`);
  if (payload.collected_amount !== undefined && payload.collected_amount !== null && isNumeric(payload.collected_amount)) {
    details.push(`Collected ৳${formatMoney(payload.collected_amount)}`);
  }
  if (payload.invoice_id && scalar(payload.invoice_id)) details.push(`Payout ref ${payload.invoice_id}`);

  return limitText(details.length ? `${label} — ${details.join(' · ')}` : label, 500, '…');
}

/** Courier charges, cash collected and payout state carried by an event (never the customer-facing payment_status). */
function financeFields(order, event, payload) {
  const fields = {};
  for (const [key, field] of [['delivery_fee', 'courierDeliveryFee'], ['cod_fee', 'courierCodFee'], ['collected_amount', 'courierCollectedAmount']]) {
    if (payload[key] !== undefined && payload[key] !== null && isNumeric(payload[key])) fields[field] = round2(payload[key]);
  }

  const finished = ['order.delivered', 'order.partial-delivery', 'order.returned', 'order.returned-to-merchant', 'order.paid-return'];
  if (finished.includes(event) && order.courierPayoutStatus !== 'paid') fields.courierPayoutStatus = 'unpaid';

  if (event === 'order.paid') {
    fields.courierPayoutStatus = 'paid';
    if (payload.invoice_id) fields.courierInvoiceId = String(payload.invoice_id).slice(0, 100);
    fields.courierPaidAt = eventTime(payload);
  }
  return fields;
}

/** Applies one event to its order. A repeated delivery of the same event is skipped by the timeline's unique hash. */
async function applyEvent(consignmentId, event, payload) {
  const order = await Order.findOne({ consignmentId, courier: 'carrybee' }).lean();
  if (!order) {
    console.info(`Carrybee webhook: no matching order for consignment ${consignmentId}`);
    return;
  }

  const courierStatus = event.replaceAll('order.', '');
  const isStatusEvent = !NON_STATUS_EVENTS.includes(event);
  const resolved = resolveCarrybeeStatus(event);

  if (!NO_TIMELINE_EVENTS.includes(event)) {
    const hash = crypto
      .createHash('sha1')
      .update(`${order.numericId ?? order._id}|${event}|${payload.timestamptz ?? ''}|${order.consignmentId}`)
      .digest('hex');

    const { created } = await recordTrackingEvent({
      order: order._id,
      courier: 'carrybee',
      messageHash: hash,
      message: timelineMessage(event, payload),
      eventAt: eventTime(payload),
      derivedStatus: resolved,
    });
    if (!created) return;
  }

  const result = await updateOrderWithTransition(order._id, resolved, (current) => ({
    ...(isStatusEvent ? { courierStatus } : {}),
    ...financeFields(current, event, payload),
  }));
  if (!result) return;

  if (event === 'order.paid') {
    await markPaidByCourierPayout(order._id, `Carrybee payout${payload.invoice_id ? ` ${payload.invoice_id}` : ''}`);
  }
  if (result.newStatus) {
    await logHistory(order._id, result.newStatus, `Carrybee webhook: ${courierStatus}${payload.reason ? ` — ${limitText(String(payload.reason), 150, '...')}` : ''}`);
  }
}

/**
 * Carrybee's contract: echo back WHATEVER value arrived in X-CB-Webhook-Integration-Header with a 202,
 * for the one-time verification handshake and for every real event. We never withhold the echo, but only
 * ACT on a payload whose secret matches Settings.
 */
export const carrybeeWebhook = asyncHandler(async (req, res) => {
  const receivedSecret = String(req.get('X-CB-Webhook-Integration-Header') ?? '').trim();
  const acknowledge = () => res.status(202).set('X-CB-Webhook-Integration-Header', receivedSecret).send('');

  // The webhook-events page documents X-Carrybee-Webhook-Signature instead: accepted for verification only.
  const verifySecret =
    receivedSecret !== '' ? receivedSecret : String(req.get('X-Carrybee-Webhook-Signature') ?? '').trim().replace(/^"+|"+$/g, '').trim();

  const payload = req.body && typeof req.body === 'object' ? req.body : {};
  const { event, consignment_id: consignmentId } = payload;

  console.info('Carrybee webhook received', { header_present: receivedSecret !== '', event });

  if (event === 'order.create-failed') {
    console.warn('Carrybee order.create-failed', { merchant_order_id: payload.merchant_order_id, reason: payload.reason, causes: payload.causes });
  }

  // Verification handshake / events without a consignment: nothing to process.
  if (event === 'webhook.integration' || !consignmentId || typeof event !== 'string') return acknowledge();

  const expected = String((await getSetting('carrybee_webhook_secret')) ?? '');
  if (expected === '' || !safeEqual(expected, verifySecret)) {
    console.warn('Carrybee webhook: secret mismatch — event ignored but acknowledged.', event);
    return acknowledge();
  }

  try {
    await applyEvent(String(consignmentId), event, payload);
  } catch (err) {
    console.error('Carrybee webhook processing failed', { event, consignmentId, error: err.message });
  }
  return acknowledge();
});