/**
 * Seam for the admin bell + push notifications (Laravel: ReturnRequestNotification and
 * CourierNoteNotification). Phase 3 connects this to the in-app notification list and push.
 * Until then nothing is delivered; the event is only logged.
 *
 * @param {'return_request'|'courier_note'} type
 * @param {{ order: object, data: object, exceptUserId?: any }} event
 */
export async function notifyAdmins(type, { order }) {
  console.info(`Admin notification "${type}" for order ${order.numericId ?? order._id} not delivered yet (arrives with Phase 3).`);
}