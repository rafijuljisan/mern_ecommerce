import mongoose from 'mongoose';
import { DELIVERY_DIRECT, isDirectDelivery } from '../../config/orderStatus.js';
import { FraudList } from '../../models/FraudList.js';
import { Order } from '../../models/Order.js';
import { OrderNote } from '../../models/OrderNote.js';
import { OrderStatusHistory } from '../../models/OrderStatusHistory.js';
import { Product } from '../../models/Product.js';
import { trackPurchase } from '../../services/analytics.js';
import { checkPhone } from '../../services/fraudCheck.js';
import { compare, lookup } from '../../services/ipGeolocation.js';
import { checkAndStore } from '../../services/steadfast.js';
import { ApiError } from '../../utils/ApiError.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { normalizeBdPhone } from '../../utils/bdPhone.js';
import { round2 } from '../../utils/money.js';
import { formatMoney, limitText, ucfirst } from '../../utils/text.js';
import { captureConfirmation, confirmationNoteBody } from '../orders/orders.confirm.js';
import { log, respond } from './orders.js';
import { EDITABLE_ITEM_STATUSES } from './resources.js';

const orderLabel = (order) => order.orderNumber ?? order.numericId;

/* ----------------------------------- IP location ----------------------------------- */

export const ipLocation = asyncHandler(async (req, res) => {
  const { order } = req;
  if (!order.ipAddress) throw new ApiError(422, 'No IP was recorded for this order.');

  const geo = await lookup(order.ipAddress);
  if (geo.status !== 'success') throw new ApiError(422, geo.message ?? 'Could not look up this IP.');

  const verdict = compare(geo, order);

  res.json({
    data: {
      ip: order.ipAddress,
      city: geo.city ?? null,
      region: geo.regionName ?? null,
      country: geo.country ?? null,
      country_code: geo.countryCode ?? null,
      isp: geo.isp ?? null,
      lat: Number(geo.lat ?? 0),
      lon: Number(geo.lon ?? 0),
      mobile: Boolean(geo.mobile),
      proxy: Boolean(geo.proxy),
      hosting: Boolean(geo.hosting),
      level: verdict.level,
      label: verdict.label,
      notes: verdict.notes,
      map_url: verdict.mapUrl,
    },
  });
});

/* ------------------------------------- fraud ------------------------------------- */

const FRAUD_REASON = 'Manually marked as fraud by admin.';

/** The format fraudGuard.evaluate() looks the phone up in (same as updateCustomer saves). */
const listPhone = (order) => normalizeBdPhone(order.customerPhone) ?? order.customerPhone;

async function blacklistPhone(order, user) {
  if (!order.customerPhone) return;

  await FraudList.findOneAndUpdate(
    { type: 'phone', value: listPhone(order) },
    { $set: { listType: 'blacklist', reason: `Auto-added: marked as fraud on order #${orderLabel(order)}`, createdBy: user._id } },
    { upsert: true, setDefaultsOnInsert: true }
  );
}

/** Orders::markAsFraud() with blacklisting on: flags the order and blacklists the phone, does not cancel. */
async function flagAsFraud(order, user) {
  order.fraudStatus = 'fraud';
  order.fraudCheckedAt = new Date();
  order.isFlagged = true;
  order.flagReasons = [...new Set([...(order.flagReasons ?? []), FRAUD_REASON])];
  await order.save();
  await blacklistPhone(order, user);
}

export const markAsFraud = asyncHandler(async (req, res) => {
  await flagAsFraud(req.order, req.user);
  await respond(res, req.order, req.user);
});

export const cancelAndFlagFraud = asyncHandler(async (req, res) => {
  const { order, user } = req;
  const reason = req.body.cancel_reason.trim();

  order.status = 'cancelled';
  order.cancelReason = reason;
  await order.save();
  await log(order, 'cancelled', `Cancelled and flagged as fraud by admin (mobile app): ${reason}`, user);

  await flagAsFraud(order, user);
  await respond(res, order, user);
});

export const markAsSafe = asyncHandler(async (req, res) => {
  req.order.fraudStatus = 'safe';
  req.order.fraudCheckedAt = new Date();
  await req.order.save();
  await respond(res, req.order, req.user);
});

export const unflagOrder = asyncHandler(async (req, res) => {
  req.order.isFlagged = false;
  req.order.flagReasons = [];
  await req.order.save();
  await respond(res, req.order, req.user);
});

export const runFraudCheck = asyncHandler(async (req, res) => {
  const { order, user } = req;
  if (!order.customerPhone) throw new ApiError(422, 'This order has no phone number.');

  let result;
  try {
    result = await checkPhone(order.customerPhone);
  } catch (err) {
    console.warn('Fraud check failed (API)', order.numericId, err.message);
    throw new ApiError(422, `Fraud check failed: ${err.message}`);
  }

  order.fraudStatus = result.status;
  order.fraudScore = result.score;
  order.fraudData = result.raw;
  order.fraudCheckedAt = new Date();
  await order.save();
  await respond(res, order, user);
});

/** fresh: true so an explicit Re-check never returns the 6-hour cached result. */
export const recheckSteadfastHistory = asyncHandler(async (req, res) => {
  const { order, user } = req;
  if (!order.customerPhone) throw new ApiError(422, 'This order has no phone number.');

  try {
    await checkAndStore(order, { fresh: true });
  } catch (err) {
    console.warn('Steadfast history check failed (API)', order.numericId, err.message);
    throw new ApiError(422, `Steadfast history check failed: ${err.message}`);
  }
  await respond(res, order, user);
});

/* ------------------------------- Meta / TikTok purchase ------------------------------- */

/**
 * Port of confirmPurchase(). Instead of a row lock, the order is claimed atomically
 * (fbPurchaseSentAt: null -> now), so a double tap can never send the event twice.
 * A failed send releases the claim again.
 */
export const confirmPurchase = asyncHandler(async (req, res) => {
  const { user } = req;

  const claimed = await Order.findOneAndUpdate(
    { _id: req.order._id, fbPurchaseSentAt: null },
    { $set: { fbPurchaseSentAt: new Date(), purchaseConfirmedBy: user._id } },
    { new: false }
  ).lean();
  if (!claimed) throw new ApiError(409, 'Purchase event was already sent for this order.');

  try {
    await trackPurchase(await Order.findById(req.order._id), { force: true, confirmedBy: user._id });
  } catch (err) {
    await Order.updateOne(
      { _id: req.order._id },
      { $set: { fbPurchaseSentAt: null, purchaseConfirmedBy: claimed.purchaseConfirmedBy ?? null } }
    );
    console.error('Purchase confirm failed', req.order.numericId, err.message);
    throw new ApiError(422, `Purchase event failed: ${err.message}`);
  }

  await respond(res, req.order, user);
});

export const resendPurchase = asyncHandler(async (req, res) => {
  const { user } = req;

  try {
    await trackPurchase(await Order.findById(req.order._id), { force: true, confirmedBy: user._id });
  } catch (err) {
    console.error('Purchase resend failed', req.order.numericId, err.message);
    throw new ApiError(422, `Purchase event failed: ${err.message}`);
  }

  await respond(res, req.order, user);
});

/* --------------------------------- direct delivery --------------------------------- */

export const markDirectDelivery = asyncHandler(async (req, res) => {
  const { user } = req;
  const note = String(req.body.note ?? '').trim();

  try {
    // The transaction makes a concurrent courier booking / second device conflict instead of overwrite.
    await mongoose.connection.transaction(async (session) => {
      const order = await Order.findById(req.order._id).session(session);
      if (!order) throw ApiError.notFound('Order not found');

      if (order.courier) throw new ApiError(422, `This order is already booked with ${ucfirst(order.courier)}.`);
      if (isDirectDelivery(order)) throw new ApiError(422, 'This order is already set to Direct Delivery.');
      if (!['pending', 'processing'].includes(order.status)) {
        throw new ApiError(422, 'Direct delivery can only be set while the order is Pending or Processing.');
      }

      const from = order.status;
      order.deliveryMethod = DELIVERY_DIRECT;
      order.status = 'processing';
      const confirmed = captureConfirmation(order, from, user); // moving pending -> processing confirms the order
      await order.save({ session });

      if (confirmed) {
        await OrderNote.create([{ order: order._id, user: user._id, body: confirmationNoteBody(user, from) }], { session });
      }
      await OrderStatusHistory.create(
        [
          {
            order: order._id,
            status: 'processing',
            note: `Direct delivery selected (no courier) via mobile app${note !== '' ? ` — ${note}` : ''}`,
            user: user._id,
          },
        ],
        { session }
      );
    });
  } catch (err) {
    if (err instanceof ApiError) throw err;
    console.error('Direct delivery set failed (API)', req.order.numericId, err);
    throw new ApiError(422, `Could not set direct delivery: ${err.message}`);
  }

  await respond(res, req.order, user);
});

export const revertDirectDelivery = asyncHandler(async (req, res) => {
  const { order, user } = req;

  if (!isDirectDelivery(order)) throw new ApiError(422, 'This order is not set to Direct Delivery.');
  if (order.status !== 'processing') throw new ApiError(422, 'Direct delivery can only be undone while the order is Processing.');

  order.deliveryMethod = null;
  order.status = 'pending';
  await order.save();
  await log(order, 'pending', 'Direct delivery undone via mobile app, back to pending', user);
  await respond(res, order, user);
});

/* ------------------------------------ order items ------------------------------------ */

/**
 * Same as OrderShow::adjustStock(): diff > 0 deducts stock, diff < 0 returns it. Variant lines
 * adjust their variant (the product total is re-derived by Product's save hook); plain products
 * adjust the product. Untracked stock is left alone. Must run inside the transaction.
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

/**
 * Port of OrderShow::updateOrderItems(): one transaction, stock adjustment, an existing discount
 * (e.g. a coupon) is preserved, plus an internal note and a status-history line.
 */
export const updateItems = asyncHandler(async (req, res) => {
  const { user } = req;
  const edits = new Map(req.body.items.map((edit) => [edit.id, edit]));

  try {
    await mongoose.connection.transaction(async (session) => {
      const order = await Order.findById(req.order._id).session(session);
      if (!order) throw ApiError.notFound('Order not found');

      if (order.courier || !EDITABLE_ITEM_STATUSES.includes(order.status)) {
        throw new ApiError(422, 'Items can no longer be edited for this order.');
      }

      // Keep any pre-existing discount (e.g. coupon) intact.
      const existingDiscount = Math.max(0, Number(order.subtotal) + Number(order.shippingCost) - Number(order.total));

      const changes = [];
      const noteLines = [];
      let newSubtotal = 0;

      for (const item of order.items) {
        const edit = edits.get(item.numericId);
        const oldQty = Number(item.quantity);
        const oldPrice = Number(item.unitPrice);
        const newQty = edit ? edit.quantity : oldQty;
        const newPrice = edit ? round2(edit.unit_price) : oldPrice;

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
              `Items edited by ${user.name ?? 'Admin'} (mobile app):\n${noteLines.join('\n')}\nOrder total: ৳${formatMoney(oldTotal)} → ৳${formatMoney(newTotal)}`,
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
            note: limitText(`Items edited via mobile app: ${changes.join('; ')}`, 250, '…'),
            user: user._id,
          },
        ],
        { session }
      );
    });
  } catch (err) {
    if (err instanceof ApiError) throw err;
    console.error('Order item edit failed (API)', req.order.numericId, err);
    throw new ApiError(422, `Could not update items: ${err.message}`);
  }

  await respond(res, req.order, user);
});