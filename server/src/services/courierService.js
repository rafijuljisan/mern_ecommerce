import { Order } from '../models/Order.js';
import { round2 } from '../utils/money.js';
import { isNumeric } from '../utils/numeric.js';
import * as carrybee from './carrybeeApi.js';
import * as steadfast from './steadfastCourier.js';

/** Port of CourierService.php for the couriers the mobile app supports (Steadfast, Carrybee). */

/** Steadfast's public tracking page uses a random token we cannot build, so only use a link the API returned. */
const steadfastTrackingUrl = (consignment) => {
  const link = consignment.tracking_link;
  return typeof link === 'string' && /^https:\/\/([a-z0-9-]+\.)?steadfast\.com\.bd\//i.test(link) ? link.slice(0, 500) : null;
};

async function bookSteadfast(order, options) {
  // Steadfast takes one free-text address, so district / thana from the picker are folded into it.
  const address = [order.shippingAddress, options.upazila_name, options.district_name, order.city].filter(Boolean).join(', ');

  const consignment = await steadfast.createOrder({
    invoice: order.orderNumber,
    recipient_name: order.customerName,
    recipient_phone: order.customerPhone,
    recipient_address: address,
    cod_amount: order.paymentMethod === 'cod' ? Number(order.total) : 0,
    note: order.notes ?? '',
  });

  return {
    courier: 'steadfast',
    consignment_id: String(consignment.consignment_id),
    tracking_number: consignment.tracking_code,
    tracking_url: steadfastTrackingUrl(consignment),
    courier_status: consignment.status ?? 'in_review',
  };
}

async function bookCarrybee(order, options) {
  for (const required of ['city_id', 'zone_id']) {
    if (!options[required]) throw new Error(`Carrybee: '${required}' is required — please select it before booking.`);
  }
  if (!(await carrybee.isConfigured())) throw new Error('Carrybee is not configured yet. Add your API credentials and store ID in Settings.');

  const weight = Math.max(1, Math.min(25000, Math.trunc(Number(options.weight_grams ?? Math.round(Number(order.weightKg ?? 0.5) * 1000)))));

  const payload = Object.fromEntries(
    Object.entries({
      store_id: await carrybee.storeId(options.store_id ?? null),
      merchant_order_id: order.orderNumber,
      delivery_type: options.delivery_type ?? 1, // 1 = Normal, 2 = Express
      product_type: options.product_type ?? 1, // 1 = Parcel
      recipient_phone: order.customerPhone,
      recipient_name: order.customerName,
      recipient_address: `${order.shippingAddress ?? ''}, ${order.city ?? ''}`.trim(),
      city_id: options.city_id,
      zone_id: options.zone_id,
      area_id: options.area_id ?? null,
      special_instruction: order.notes ?? null,
      product_description: `Order #${order.orderNumber}`,
      item_weight: weight,
      item_quantity: Math.max(1, (order.items ?? []).reduce((sum, i) => sum + Number(i.quantity), 0)),
      collectable_amount: order.paymentMethod === 'cod' ? Math.round(Number(order.total)) : 0,
    }).filter(([, v]) => v !== null && v !== undefined)
  );

  const result = await carrybee.createOrder(payload);
  if (!result.consignment_id) throw new Error('Carrybee: booking failed — no consignment ID returned.');

  return {
    courier: 'carrybee',
    consignment_id: String(result.consignment_id),
    tracking_number: String(result.consignment_id),
    tracking_url: carrybee.trackingUrl(String(result.consignment_id)),
    courier_status: 'pending',
    delivery_fee: isNumeric(result.delivery_fee) ? round2(result.delivery_fee) : null,
    cod_fee: isNumeric(result.cod_fee) ? round2(result.cod_fee) : null,
  };
}

/** Books a parcel with the courier. `options` carries what the booking screen picked (thana, city/zone/area, store, weight). */
export function bookWithCourier(order, courier, options = {}) {
  if (courier === 'steadfast') return bookSteadfast(order, options);
  if (courier === 'carrybee') return bookCarrybee(order, options);
  throw new Error(`Unsupported courier: ${courier}`);
}

/**
 * Saves the charges, collected cash and payout reference Carrybee reports for a parcel. Payout is
 * only set to "paid" when Carrybee's payment_status says exactly that.
 */
async function storeCarrybeeFinance(order, details) {
  const set = {};
  for (const [key, field] of [['delivery_fee', 'courierDeliveryFee'], ['cod_fee', 'courierCodFee'], ['collected_amount', 'courierCollectedAmount']]) {
    if (isNumeric(details[key])) set[field] = round2(details[key]);
  }
  if (details.invoice_id) set.courierInvoiceId = String(details.invoice_id).slice(0, 100);
  if (String(details.payment_status ?? '').toLowerCase() === 'paid') set.courierPayoutStatus = 'paid';

  if (Object.keys(set).length) await Order.updateOne({ _id: order._id }, { $set: set });
}

/** Current raw courier status text for a booked order, or null. Never throws. */
export async function syncStatus(order) {
  if (!order.courier || !order.consignmentId) return null;

  try {
    if (order.courier === 'steadfast') return await steadfast.statusByConsignmentId(order.consignmentId);
    if (order.courier === 'carrybee') {
      const details = await carrybee.orderDetails(order.consignmentId);
      await storeCarrybeeFinance(order, details);
      return details.transfer_status ?? null;
    }
  } catch (err) {
    console.warn('CourierService.syncStatus failed —', err.message);
  }
  return null; // RedX / Pathao are not supported here
}