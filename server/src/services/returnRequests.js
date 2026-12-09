import { canRequestReturn, isSteadfastParcel } from '../config/courier.js';
import { OrderStatusHistory } from '../models/OrderStatusHistory.js';
import { ApiError } from '../utils/ApiError.js';
import { withLock } from '../utils/keyedMutex.js';
import { cacheForget, cacheGet, cacheSet } from '../utils/memoryCache.js';
import { limitText } from '../utils/text.js';
import { notifyAdmins } from './adminNotifications.js';
import { logHistory, updateOrderWithTransition } from './courierSync.js';
import { createReturnRequest as steadfastCreate, findReturnRequestByConsignment } from './steadfastCourier.js';

/**
 * Steadfast return requests (port of ReturnRequestService.php). No extra columns: every status change
 * is a history row "Return request #ID: status", which is also what makes apply() idempotent, so a
 * webhook and a manual Refresh can never double-process.
 */
const cacheKey = (order) => `steadfast_return_request:${order.consignmentId}`;

const withTimeout = (promise, ms) =>
  Promise.race([
    promise,
    new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Steadfast lookup timed out.')), ms).unref();
    }),
  ]);

/**
 * The newest return request for the order's parcel, cached so screens never hit the API repeatedly.
 * Never throws and never blocks the order screen for long.
 */
export async function currentReturnRequest(order) {
  if (!isSteadfastParcel(order)) return null;

  const cached = cacheGet(cacheKey(order));
  if (cached) return cached.request;

  try {
    const request = await withTimeout(findReturnRequestByConsignment(order.consignmentId), 6000);
    cacheSet(cacheKey(order), { request }, 5 * 60_000);
    return request;
  } catch (err) {
    console.warn('Steadfast return request lookup failed:', err.message, String(order._id));
    cacheSet(cacheKey(order), { request: null }, 60_000);
    return null;
  }
}

/** Records a return request status and moves the order forward. Safe to call repeatedly (and from a webhook). */
export async function applyReturnRequest(order, request, { notify = true, exceptUserId = null } = {}) {
  const status = String(request.status ?? '').toLowerCase();
  const id = request.id ?? null;
  if (status === '' || id === null) return false;

  // A webhook and a manual Refresh arriving together queue up here.
  const changed = await withLock(`return-request:${order._id}`, async () => {
    const last = await OrderStatusHistory.findOne({ order: order._id, note: /^Return request #/ })
      .sort({ createdAt: -1, _id: -1 })
      .select('note')
      .lean();
    const match = last && /^Return request #(\d+): (\w+)/.exec(last.note);
    if (match && Number(match[1]) === Number(id) && match[2] === status) return false;

    const target = { approved: 'returning', processing: 'returning', completed: 'returned' }[status] ?? null;
    const result = await updateOrderWithTransition(order._id, target, (current, newStatus) =>
      newStatus === 'returned' && current.courierPayoutStatus !== 'paid' ? { courierPayoutStatus: 'unpaid' } : {}
    );
    if (!result) return false;

    let note = `Return request #${id}: ${status}`;
    if (status === 'pending' && request.reason) note += ` — ${request.reason}`;
    await logHistory(order._id, result.currentStatus, limitText(note, 250, '…'));
    return true;
  });

  if (!changed) return false;

  // Drop the cached request so the order screen shows the new status immediately.
  cacheForget(cacheKey(order));

  if (notify) {
    try {
      await notifyAdmins('return_request', {
        order,
        data: { id, status, reason: request.reason ?? null },
        exceptUserId, // the admin who triggered a manual Refresh does not need an alert
      });
    } catch (err) {
      console.warn('Return request notification skipped:', err.message);
    }
  }
  return true;
}

/** Asks Steadfast to bring the parcel back. Throws a 422 ApiError when a return cannot be requested. */
export async function createReturnRequest(order, reason, actingUserId) {
  if (!canRequestReturn(order)) {
    throw new ApiError(422, 'A return can only be requested for a booked Steadfast parcel that is Processing, Shipped or Out for delivery.');
  }

  const request = await steadfastCreate(order.consignmentId, reason);
  cacheSet(cacheKey(order), { request }, 5 * 60_000);

  // The create response carries no reason unless we add it.
  if (reason && !request.reason) request.reason = reason;

  await applyReturnRequest(order, request, { exceptUserId: actingUserId });
  return request;
}

/** Fetches the live state from Steadfast and applies any change. Errors are thrown so the caller can show them. */
export async function syncReturnRequest(order, actingUserId) {
  if (!isSteadfastParcel(order)) return null;

  const request = await findReturnRequestByConsignment(order.consignmentId);
  cacheSet(cacheKey(order), { request }, 5 * 60_000);

  if (request) await applyReturnRequest(order, request, { exceptUserId: actingUserId });
  return request;
}