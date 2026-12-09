import { SOURCES, sourceLabel } from '../../services/trafficSource.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as actions from './orders.actions.service.js';
import { getDetail } from './orders.service.js';

/** Runs one action, then answers with the refreshed order. */
const run = (action, message) =>
  asyncHandler(async (req, res) => {
    await action(req.params.id, req.body, req.user);
    res.json({ success: true, data: await getDetail(req.params.id), message });
  });

export const releaseHold = run(actions.releaseHold, 'Order released from hold.');
export const releaseSchedule = run(actions.releaseSchedule, 'Order released back to pending.');
export const updatePaymentStatus = run(actions.updatePaymentStatus, 'Payment status updated.');
export const updateCustomer = run(actions.updateCustomer, 'Order details updated.');
export const updateTracking = run(actions.updateTracking, 'Tracking information saved.');
export const updateTrafficSource = run(actions.updateTrafficSource, 'Order source updated.');
export const markDirectDelivery = run(actions.markDirectDelivery, 'Order set to Direct Delivery. Mark it Shipped / Delivered when ready.');
export const revertDirectDelivery = run(actions.revertDirectDelivery, 'Direct delivery removed. You can now book a courier.');
export const updateItems = run(actions.updateItems, 'Order items updated. Totals and stock adjusted.');
export const cancelCarrybeeParcel = run(actions.cancelCarrybeeParcel, 'Carrybee parcel cancelled. The order is back to Pending.');

export const trafficSources = asyncHandler(async (_req, res) => {
  res.json({
    success: true,
    data: Object.keys(SOURCES).map((value) => ({ value, label: sourceLabel(value) })),
  });
});