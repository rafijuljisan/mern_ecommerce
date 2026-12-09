import { Order } from '../../models/Order.js';
import { trackPurchase } from '../../services/analytics.js';
import { checkPhone } from '../../services/fraudCheck.js';
import { compare, lookup } from '../../services/ipGeolocation.js';
import { checkAndStore } from '../../services/steadfast.js';
import { ApiError } from '../../utils/ApiError.js';
import { saveEntry } from '../fraud/fraud.service.js';
import { applyStatus } from './orders.actions.service.js';

const FRAUD_REASON = 'Manually marked as fraud by admin.';
const label = (order) => `#${order.orderNumber ?? order.numericId}`;

async function loadOrder(id) {
  const order = await Order.findById(id);
  if (!order) throw ApiError.notFound('Order not found');
  return order;
}

/* ------------------------------------- fraud ------------------------------------- */

export async function runFraudCheck(id) {
  const order = await loadOrder(id);
  if (!order.customerPhone) throw new ApiError(422, 'This order has no phone number.');

  let result;
  try {
    result = await checkPhone(order.customerPhone);
  } catch (err) {
    console.warn('Fraud check failed', id, err.message);
    throw new ApiError(422, `Fraud check failed: ${err.message}`);
  }

  order.fraudStatus = result.status;
  order.fraudScore = result.score;
  order.fraudData = result.raw;
  order.fraudCheckedAt = new Date();
  await order.save();
}

/** fresh: true, so an explicit re-check never returns the 6-hour cached result. */
export async function recheckSteadfast(id) {
  const order = await Order.findById(id).lean();
  if (!order) throw ApiError.notFound('Order not found');
  if (!order.customerPhone) throw new ApiError(422, 'This order has no phone number.');

  try {
    await checkAndStore(order, { fresh: true });
  } catch (err) {
    console.warn('Steadfast history check failed', id, err.message);
    throw new ApiError(422, `Steadfast history check failed: ${err.message}`);
  }
}

/** Flags the order and (optionally) blacklists the phone. Does not cancel. */
async function flagAsFraud(order, user, blacklistPhone) {
  order.fraudStatus = 'fraud';
  order.fraudCheckedAt = new Date();
  order.isFlagged = true;
  order.flagReasons = [...new Set([...(order.flagReasons ?? []), FRAUD_REASON])];
  await order.save();

  if (blacklistPhone && order.customerPhone) {
    await saveEntry(
      { type: 'phone', value: order.customerPhone, listType: 'blacklist', reason: `Auto-added: marked as fraud on order ${label(order)}` },
      user
    );
  }
}

export async function markAsFraud(id, body, user) {
  await flagAsFraud(await loadOrder(id), user, body.blacklistPhone);
}

export async function markAsSafe(id) {
  const order = await loadOrder(id);
  order.fraudStatus = 'safe';
  order.fraudCheckedAt = new Date();
  await order.save();
}

export async function clearFlag(id) {
  const order = await loadOrder(id);
  order.isFlagged = false;
  order.flagReasons = [];
  await order.save();
}

/** Cancels with a reason, then flags as fraud and blacklists the phone. */
export async function cancelAndFlag(id, body, user) {
  const order = await loadOrder(id);
  if (order.status === 'lost') throw new ApiError(422, 'This order was written off as lost. Reverse the incident in Stock Incidents first.');

  if (order.status !== 'cancelled') {
    order.cancelReason = body.reason;
    await applyStatus(order, 'cancelled', `Cancelled and flagged as fraud by admin: ${body.reason}`, user);
  }
  await flagAsFraud(order, user, true);
}

/* ---------------------------------- Meta / TikTok ---------------------------------- */

/**
 * Atomic claim (fbPurchaseSentAt: null -> now): a double tap or a second admin can never send twice.
 * A failed send releases the claim again.
 */
export async function sendPurchase(id, user) {
  const claimed = await Order.findOneAndUpdate(
    { _id: id, fbPurchaseSentAt: null },
    { $set: { fbPurchaseSentAt: new Date(), purchaseConfirmedBy: user._id } },
    { new: false }
  ).lean();

  if (!claimed) {
    if (!(await Order.exists({ _id: id }))) throw ApiError.notFound('Order not found');
    throw new ApiError(409, 'Purchase event was already sent for this order.');
  }

  try {
    await trackPurchase(await Order.findById(id), { force: true, confirmedBy: user._id });
  } catch (err) {
    await Order.updateOne({ _id: id }, { $set: { fbPurchaseSentAt: null, purchaseConfirmedBy: claimed.purchaseConfirmedBy ?? null } });
    console.error('Purchase confirm failed', id, err.message);
    throw new ApiError(422, `Purchase event failed: ${err.message}`);
  }
}

export async function confirmPurchase(id, _body, user) {
  await sendPurchase(id, user);
}

export async function resendPurchase(id, _body, user) {
  const order = await loadOrder(id);

  try {
    await trackPurchase(order, { force: true, confirmedBy: user._id });
  } catch (err) {
    console.error('Purchase resend failed', id, err.message);
    throw new ApiError(422, `Purchase event failed: ${err.message}`);
  }
}

/** Only clean, unsent, active orders are sent. Flagged / fraud / cancelled / lost / sent ones are skipped. */
export async function bulkConfirmPurchase({ ids }, user) {
  const orders = await Order.find({ _id: { $in: ids } }).select('orderNumber numericId status isFlagged fraudStatus fbPurchaseSentAt').lean();
  const skipped = orders.length < ids.length ? [`${ids.length - orders.length} order(s) not found`] : [];
  let done = 0;

  for (const order of orders) {
    const name = label(order);

    if (order.fbPurchaseSentAt) skipped.push(`${name} (already sent)`);
    else if (['cancelled', 'lost'].includes(order.status)) skipped.push(`${name} (${order.status})`);
    else if (order.isFlagged || order.fraudStatus === 'fraud') skipped.push(`${name} (flagged / fraud, confirm it individually)`);
    else {
      try {
        // eslint-disable-next-line no-await-in-loop
        await sendPurchase(order._id, user);
        done += 1;
      } catch (err) {
        skipped.push(`${name} (${err.message})`);
      }
    }
  }

  return { done, skipped };
}

/* ---------------------------------- IP location ---------------------------------- */

export async function ipLocation(id) {
  const order = await Order.findById(id).lean();
  if (!order) throw ApiError.notFound('Order not found');
  if (!order.ipAddress) throw new ApiError(422, 'No IP was recorded for this order.');

  const geo = await lookup(order.ipAddress);
  if (geo.status !== 'success') throw new ApiError(422, geo.message ?? 'Could not look up this IP.');

  const verdict = compare(geo, order);

  return {
    ip: order.ipAddress,
    city: geo.city ?? null,
    region: geo.regionName ?? null,
    country: geo.country ?? null,
    countryCode: geo.countryCode ?? null,
    isp: geo.isp ?? null,
    lat: Number(geo.lat ?? 0),
    lon: Number(geo.lon ?? 0),
    mobile: Boolean(geo.mobile),
    proxy: Boolean(geo.proxy),
    hosting: Boolean(geo.hosting),
    level: verdict.level,
    label: verdict.label,
    notes: verdict.notes,
    mapUrl: verdict.mapUrl,
  };
}