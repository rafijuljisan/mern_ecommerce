import mongoose from 'mongoose';
import { DELIVERY_DIRECT, isDirectDelivery } from '../../config/orderStatus.js';
import { Order } from '../../models/Order.js';
import { OrderNote } from '../../models/OrderNote.js';
import { OrderStatusHistory } from '../../models/OrderStatusHistory.js';
import { Product } from '../../models/Product.js';
import * as carrybee from '../../services/carrybeeApi.js';
import { sourceLabel } from '../../services/trafficSource.js';
import { ApiError } from '../../utils/ApiError.js';
import { normalizeBdPhone } from '../../utils/bdPhone.js';
import { round2 } from '../../utils/money.js';
import { formatMoney, limitText, ucfirst } from '../../utils/text.js';
import { captureConfirmation, confirmationNoteBody } from './orders.confirm.js';

/** Statuses in which items may still be edited (and only while no courier is booked). */
export const EDITABLE_ITEM_STATUSES = ['pending', 'scheduled', 'on_hold', 'processing'];

const CARRYBEE_CANCELLABLE_STATUSES = ['processing', 'shipped', 'assigned_for_delivery'];
const CARRYBEE_FINAL_COURIER_STATUSES = [
  'delivered',
  'partial-delivery',
  'returned',
  'returned-at-sorting',
  'returned-in-transit',
  'returned-to-merchant',
  'paid-return',
  'exchange',
  'paid',
];

const normalizeCourierStatus = (status) => String(status ?? '').trim().toLowerCase().replace(/[\s_]+/g, '-');

async function loadOrder(id, session = null) {
  const order = await Order.findById(id).session(session);
  if (!order) throw ApiError.notFound('Order not found');
  return order;
}

/**
 * Moves an order to a new status: records the first confirmation (never overwritten), saves, and
 * writes the timeline line. Pass the session when running inside a transaction.
 */
export async function applyStatus(order, status, note, user, session = null) {
  const from = order.status;
  order.status = status;
  const confirmed = captureConfirmation(order, from, user);
  await order.save({ session });

  const options = session ? { session } : undefined;

  if (confirmed) {
    await OrderNote.create([{ order: order._id, user: user._id, body: confirmationNoteBody(user, from) }], options);
  }
  await OrderStatusHistory.create(
    [{ order: order._id, status, note: limitText(note, 250, '…'), user: user._id }],
    options
  );
}

const addHistory = (order, note, user) =>
  OrderStatusHistory.create({ order: order._id, status: order.status, note: limitText(note, 250, '…'), user: user._id });

/* ------------------------------ hold / schedule release ------------------------------ */

export async function releaseHold(id, _body, user) {
  const order = await loadOrder(id);
  if (order.status !== 'on_hold') throw new ApiError(422, 'This order is not on hold.');

  const restoreTo = order.previousStatus || 'pending';
  order.previousStatus = null;
  order.holdReason = null;

  await applyStatus(order, restoreTo, `Released from hold, restored to ${restoreTo}`, user);
}

export async function releaseSchedule(id, _body, user) {
  const order = await loadOrder(id);
  if (order.status !== 'scheduled') throw new ApiError(422, 'This order is not scheduled.');

  order.shipAfter = null;
  await applyStatus(order, 'pending', 'Released from schedule manually by admin', user);
}

/* ---------------------------------- simple fields ---------------------------------- */

export async function updatePaymentStatus(id, body) {
  const order = await loadOrder(id);
  order.paymentStatus = body.status;
  await order.save();
}

export async function updateCustomer(id, body) {
  const order = await loadOrder(id);

  let phone = null;
  if (body.phone) {
    phone = normalizeBdPhone(body.phone);
    if (!phone) {
      throw new ApiError(422, 'Invalid phone number', [
        { field: 'phone', message: 'Enter a valid 11-digit mobile number, e.g. 01712345678.' },
      ]);
    }
  }

  Object.assign(order, {
    customerName: body.name.trim(),
    customerEmail: body.email || null,
    customerPhone: phone,
    shippingAddress: body.address,
    city: body.city || null,
    postalCode: body.postal || null,
    notes: body.notes || null,
  });
  await order.save();
}

export async function updateTracking(id, body, user) {
  const order = await loadOrder(id);

  order.trackingNumber = body.trackingNumber ?? null;
  order.trackingUrl = body.trackingUrl ?? null;

  // Auto-advance to "shipped" when a tracking number is added.
  if (body.trackingNumber && !['shipped', 'delivered', 'cancelled'].includes(order.status)) {
    await applyStatus(order, 'shipped', 'Marked as shipped after tracking number added by admin', user);
  } else {
    await order.save();
  }
}

export async function updateTrafficSource(id, body, user) {
  const order = await loadOrder(id);
  if (order.trafficSource === body.source) return;

  const old = sourceLabel(order.trafficSource);
  order.trafficSource = body.source;
  await order.save();
  await addHistory(order, `Order source changed by admin: ${old} → ${sourceLabel(body.source)}`, user);
}

/* --------------------------------- direct delivery --------------------------------- */

export async function markDirectDelivery(id, body, user) {
  const note = String(body.note ?? '').trim();

  try {
    await mongoose.connection.transaction(async (session) => {
      const order = await loadOrder(id, session);

      if (order.courier) throw new ApiError(422, `This order is already booked with ${ucfirst(order.courier)}.`);
      if (isDirectDelivery(order)) throw new ApiError(422, 'This order is already set to Direct Delivery.');
      if (!['pending', 'processing'].includes(order.status)) {
        throw new ApiError(422, 'Direct delivery can only be set while the order is Pending or Processing.');
      }

      order.deliveryMethod = DELIVERY_DIRECT;
      await applyStatus(order, 'processing', `Direct delivery selected (no courier)${note ? ` — ${note}` : ''}`, user, session);
    });
  } catch (err) {
    if (err instanceof ApiError) throw err;
    console.error('Direct delivery set failed', id, err);
    throw new ApiError(422, `Could not set direct delivery: ${err.message}`);
  }
}

export async function revertDirectDelivery(id, _body, user) {
  const order = await loadOrder(id);

  if (!isDirectDelivery(order)) throw new ApiError(422, 'This order is not set to Direct Delivery.');
  if (order.status !== 'processing') throw new ApiError(422, 'Direct delivery can only be undone while the order is Processing.');

  order.deliveryMethod = null;
  await applyStatus(order, 'pending', 'Direct delivery undone by admin, back to pending', user);
}

/* ------------------------------------ order items ------------------------------------ */

/**
 * diff > 0 deducts stock, diff < 0 returns it. Variant lines adjust their variant (the product total
 * is re-derived by Product's save hook); plain products adjust the product. Untracked stock is left alone.
 */
async function adjustStock(item, diff, session) {
  if (diff === 0 || !item.product) return;

  const product = await Product.findById(item.product).session(session);
  if (!product) return;

  const variant = item.variantId ? product.variants.id(item.variantId) : null;
  const target = variant ?? (product.variants.length ? null : product);
  if (!target || !target.trackStock) return;

  const stock = Number(target.stockQuantity ?? 0);
  if (diff > 0 && stock < diff) {
    throw new ApiError(422, `Not enough stock for "${item.productName}" (available: ${stock}, need ${diff} more).`);
  }

  target.stockQuantity = stock - diff;
  await product.save({ session });
}

export async function updateItems(id, body, user) {
  const edits = new Map(body.items.map((edit) => [String(edit.id), edit]));

  try {
    await mongoose.connection.transaction(async (session) => {
      const order = await loadOrder(id, session);

      if (order.courier || !EDITABLE_ITEM_STATUSES.includes(order.status)) {
        throw new ApiError(422, 'Items can no longer be edited for this order.');
      }

      // Keep any pre-existing discount (e.g. a coupon) intact.
      const existingDiscount = Math.max(0, Number(order.subtotal) + Number(order.shippingCost) - Number(order.total));

      const changes = [];
      const noteLines = [];
      let newSubtotal = 0;

      for (const item of order.items) {
        const edit = edits.get(String(item._id));
        const oldQty = Number(item.quantity);
        const oldPrice = Number(item.unitPrice);
        const newQty = edit ? edit.quantity : oldQty;
        const newPrice = edit ? round2(edit.unitPrice) : oldPrice;

        const qtyChanged = newQty !== oldQty;
        const priceChanged = Math.abs(newPrice - oldPrice) > 0.004;
        const lineSubtotal = round2(newQty * newPrice);

        // eslint-disable-next-line no-await-in-loop
        if (qtyChanged) await adjustStock(item, newQty - oldQty, session);

        if (qtyChanged || priceChanged) {
          item.quantity = newQty;
          item.unitPrice = newPrice;
          item.subtotal = lineSubtotal;

          const parts = [];
          const detail = [];
          if (qtyChanged) {
            parts.push(`qty ${oldQty}→${newQty}`);
            detail.push(`Quantity: ${oldQty} → ${newQty}`);
          }
          if (priceChanged) {
            parts.push(`price ৳${formatMoney(oldPrice)}→৳${formatMoney(newPrice)}`);
            detail.push(`Unit price: ৳${formatMoney(oldPrice)} → ৳${formatMoney(newPrice)}`);
          }

          changes.push(`${item.productName} (${parts.join(', ')})`);
          noteLines.push(`• ${item.productName}${item.variantName ? ` (${item.variantName})` : ''} — ${detail.join(' | ')}`);
        }

        newSubtotal += lineSubtotal;
      }

      if (!changes.length) return;

      newSubtotal = round2(newSubtotal);
      const newTotal = Math.max(0, round2(newSubtotal + Number(order.shippingCost) - existingDiscount));
      const oldTotal = Number(order.total);

      order.subtotal = newSubtotal;
      order.total = newTotal;
      await order.save({ session });

      await OrderNote.create(
        [
          {
            order: order._id,
            user: user._id,
            body: limitText(
              `Items edited by ${user.name ?? 'Admin'}:\n${noteLines.join('\n')}\nOrder total: ৳${formatMoney(oldTotal)} → ৳${formatMoney(newTotal)}`,
              2000,
              '…'
            ),
          },
        ],
        { session }
      );
      await OrderStatusHistory.create(
        [
          {
            order: order._id,
            status: order.status,
            note: limitText(`Items edited by admin: ${changes.join('; ')}`, 250, '…'),
            user: user._id,
          },
        ],
        { session }
      );
    });
  } catch (err) {
    if (err instanceof ApiError) throw err;
    console.error('Order item edit failed', id, err);
    throw new ApiError(422, `Could not update items: ${err.message}`);
  }
}

/* --------------------------------- Carrybee cancel --------------------------------- */

function canCancelCarrybee(order) {
  return (
    order.courier === 'carrybee' &&
    Boolean(order.consignmentId) &&
    CARRYBEE_CANCELLABLE_STATUSES.includes(order.status) &&
    !CARRYBEE_FINAL_COURIER_STATUSES.includes(normalizeCourierStatus(order.courierStatus))
  );
}

/** Cancels the parcel at Carrybee, detaches the courier and sends the order back to Pending. */
export async function cancelCarrybeeParcel(id, body, user) {
  const reason = String(body.reason ?? '').trim() || 'Cancelled by merchant';

  const order = await loadOrder(id);
  if (!canCancelCarrybee(order)) throw new ApiError(422, 'This parcel can no longer be cancelled.');

  const consignmentId = String(order.consignmentId);

  try {
    await carrybee.cancelOrder(consignmentId, reason);
  } catch (err) {
    console.warn('Carrybee cancel failed', id, err.message);
    throw new ApiError(502, `Carrybee did not cancel the parcel: ${err.message}`);
  }

  // The booking may have changed while we were talking to Carrybee: leave it alone then.
  const fresh = await loadOrder(id);
  if (String(fresh.consignmentId) !== consignmentId) return;

  Object.assign(fresh, {
    courier: null,
    consignmentId: null,
    trackingNumber: null,
    trackingUrl: null,
    courierStatus: null,
    courierDeliveryFee: null,
    courierCodFee: null,
    courierCollectedAmount: null,
    courierPayoutStatus: null,
    courierInvoiceId: null,
    courierPaidAt: null,
  });

  await applyStatus(fresh, 'pending', `Carrybee parcel ${consignmentId} cancelled by admin — ${reason}`, user);
}