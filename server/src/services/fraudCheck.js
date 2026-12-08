import { normalizeBdPhone } from '../utils/bdPhone.js';
import { round2 } from '../utils/money.js';
import * as carrybee from './carrybeeHistory.js';
import { cachedFraudScore } from './steadfast.js';

const unknown = (reason = '') => ({ status: 'unknown', score: null, raw: { error: reason } });

function determineStatus(cancelRatio, totalDeliveries) {
  if (cancelRatio === null || totalDeliveries === 0) return 'unknown';
  if (cancelRatio >= 70) return 'fraud';
  if (cancelRatio >= 40) return 'suspicious';
  return 'safe';
}

/**
 * Port of FraudCheckService::check(): aggregates a phone number's courier history.
 * Sources: Steadfast and Carrybee. Pathao / RedX / Paperfly came from the czbd/courier-checker
 * Laravel package and are not ported, so their keys stay null in `raw`.
 *
 * @returns {Promise<{status: 'safe'|'suspicious'|'fraud'|'unknown', score: number|null, raw: object}>}
 */
export async function checkPhone(rawPhone) {
  const phone = normalizeBdPhone(rawPhone);
  if (!phone) return unknown('Invalid BD phone format');

  const raw = { steadfast: null, pathao: null, redx: null, paperfly: null, carrybee: null };
  let totalSuccess = 0;
  let totalCancel = 0;
  let sfCancelRatio = null;

  // Steadfast: documented API, 6-hour cache shared with checkAndStore().
  try {
    const sf = await cachedFraudScore(phone);
    raw.steadfast_score = sf;
    sfCancelRatio = sf.cancellation_ratio ?? null;

    // Only aggregate Steadfast here when exact counts exist; otherwise the History card is the place to read it.
    if (sf.delivered_count !== null && sf.cancelled_count !== null && sf.delivered_count + sf.cancelled_count > 0) {
      const total = sf.delivered_count + sf.cancelled_count;
      raw.steadfast = {
        success: sf.delivered_count,
        cancel: sf.cancelled_count,
        total,
        success_ratio: round2((sf.delivered_count / total) * 100),
      };
      totalSuccess += sf.delivered_count;
      totalCancel += sf.cancelled_count;
    }
  } catch (err) {
    console.warn('FraudCheck: Steadfast check failed:', err.message);
    raw.steadfast = { error: err.message };
  }

  // Carrybee: merchant-dashboard customer lookup.
  try {
    if (carrybee.isConfigured()) {
      const cb = await carrybee.check(phone);
      // No finished parcels = unknown, not a clean 0% record: leave it out.
      if ((cb.total ?? 0) > 0) {
        raw.carrybee = cb;
        totalSuccess += cb.success;
        totalCancel += cb.cancel;
      }
    }
  } catch (err) {
    console.warn('FraudCheck: Carrybee check failed:', err.message);
    raw.carrybee = { error: err.message };
  }

  const total = totalSuccess + totalCancel;
  raw.aggregate = {
    total_success: totalSuccess,
    total_cancel: totalCancel,
    total_deliveries: total,
    success_ratio: total > 0 ? round2((totalSuccess / total) * 100) : null,
    cancel_ratio: total > 0 ? round2((totalCancel / total) * 100) : null,
  };

  let cancelRatio = null;
  let basis = 0;
  if (total > 0) {
    cancelRatio = raw.aggregate.cancel_ratio;
    basis = total;
  } else if (sfCancelRatio !== null) {
    // No exact counts anywhere: fall back to Steadfast's own ratio.
    cancelRatio = Number(sfCancelRatio);
    basis = 1;
  }

  return { status: determineStatus(cancelRatio, basis), score: cancelRatio, raw };
}