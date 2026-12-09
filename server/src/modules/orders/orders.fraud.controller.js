import { asyncHandler } from '../../utils/asyncHandler.js';
import * as fraud from './orders.fraud.service.js';
import { getDetail } from './orders.service.js';

/** Runs one action, then answers with the refreshed order. */
const run = (action, message) =>
  asyncHandler(async (req, res) => {
    await action(req.params.id, req.body, req.user);
    res.json({ success: true, data: await getDetail(req.params.id), message });
  });

export const runFraudCheck = run(fraud.runFraudCheck, 'Fraud check completed.');
export const recheckSteadfast = run(fraud.recheckSteadfast, 'Steadfast courier history updated.');
export const markAsFraud = run(fraud.markAsFraud, 'Order marked as fraud.');
export const markAsSafe = run(fraud.markAsSafe, 'Order marked as safe.');
export const clearFlag = run(fraud.clearFlag, 'Order cleared from flagged review.');
export const cancelAndFlag = run(fraud.cancelAndFlag, 'Order cancelled and flagged as fraud.');
export const confirmPurchase = run(fraud.confirmPurchase, 'Purchase event sent to Meta.');
export const resendPurchase = run(fraud.resendPurchase, 'Purchase event re-sent to Meta.');

export const bulkConfirmPurchase = asyncHandler(async (req, res) => {
  const { done, skipped } = await fraud.bulkConfirmPurchase(req.body, req.user);

  res.json({
    success: true,
    message: `${done} purchase event(s) sent${skipped.length ? `, ${skipped.length} skipped` : ''}.`,
    data: { done, skipped },
  });
});

export const ipLocation = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await fraud.ipLocation(req.params.id) });
});