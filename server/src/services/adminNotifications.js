import { adminIds, courierNoteNotification, deliver, newOrderNotification, returnRequestNotification } from './notifications.js';

/**
 * Bell + push for every super admin (Laravel: User::where('is_admin', true)->each->notify()).
 * Callers wrap this in try/catch (or .catch), so a notification problem never affects the real work.
 *
 * @param {'new_order'|'return_request'|'courier_note'} type
 * @param {{ order: object, data?: object, exceptUserId?: any }} event
 *   exceptUserId: the admin who triggered it and does not need an alert
 */
const BUILDERS = {
  new_order: (order) => newOrderNotification(order),
  return_request: (order, data) => returnRequestNotification(order, data),
  courier_note: (order, data) => courierNoteNotification(order, data.message, Boolean(data.isRiderNote)),
};

export async function notifyAdmins(type, { order, data = {}, exceptUserId = null }) {
  const build = BUILDERS[type];
  if (!build) throw new Error(`Unknown admin notification type "${type}".`);

  await deliver(await adminIds(exceptUserId), build(order, data));
}