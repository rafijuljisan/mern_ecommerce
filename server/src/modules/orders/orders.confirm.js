import { CONFIRMABLE_FROM, statusLabel } from '../../config/orderStatus.js';

/**
 * Port of Order::captureConfirmation(): the FIRST time a logged-in person moves an order into
 * Processing from pending / on hold / scheduled, remember who confirmed it. Never overwritten;
 * courier webhooks and jobs have no user, so they never count. Call it right after setting
 * order.status = 'processing' (and before saving). Returns true when a confirmation was recorded.
 */
export function captureConfirmation(order, from, user) {
  if (!user || order.status !== 'processing' || order.confirmedAt || !CONFIRMABLE_FROM.includes(from)) return false;

  order.confirmedBy = user._id;
  order.confirmedAt = new Date();
  order.confirmedFrom = from;
  return true;
}

/** Internal note written when a confirmation was recorded (Order::writeConfirmationNote()). */
export const confirmationNoteBody = (user, from) =>
  `✅ Order confirmed by ${user.name ?? 'Admin'} (${statusLabel(from)} → Processing)`;
