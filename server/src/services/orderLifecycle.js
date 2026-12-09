import { Order } from '../models/Order.js';
import { trackLifecycle } from './analytics.js';
import { LIFECYCLE_EVENTS } from './conversions.js';

/**
 * Port of OrderTrackingObserver: fires Shipped / Delivered / Returning / Returned whenever an order's
 * status changes (admin UI, mobile API, courier webhooks). Only orders whose Purchase event staff
 * confirmed are reported, so fake / fraud orders never reach ad platforms. Never throws.
 */
export function onOrderStatusChanged(orderId, status) {
  const eventName = LIFECYCLE_EVENTS.BY_STATUS[status];
  if (!eventName) return;

  setImmediate(async () => {
    try {
      const order = await Order.findById(orderId).lean();
      if (!order?.fbPurchaseSentAt) return;
      // The new status is passed in, because a surrounding transaction may not have committed yet.
      await trackLifecycle({ ...order, status }, eventName);
    } catch (err) {
      console.warn('Order lifecycle event skipped:', String(orderId), eventName, err.message);
    }
  });
}