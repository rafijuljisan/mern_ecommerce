import { Order } from '../models/Order.js';
import { Role } from '../models/Role.js';
import { User } from '../models/User.js';
import { limitText } from '../utils/text.js';
import { deliver, orderNoteNotification } from './notifications.js';

/**
 * Bell + push when someone adds an internal note to an order.
 * ASSUMPTION (OrderNoteNotificationService.php was not available): everyone except the author who can
 * both open orders and read their notes (orders.view + orders.notes; super admins always can).
 * Change `recipientIds` if Laravel notifies a different group.
 */
const EXCERPT_LENGTH = 120;

async function recipientIds(authorId) {
  const roleIds = (await Role.find({ permissions: 'orders.notes' }).select('_id').lean()).map((role) => role._id);

  const candidates = await User.find({
    _id: { $ne: authorId },
    $or: [{ isAdmin: true }, { permissions: 'orders.notes' }, ...(roleIds.length ? [{ role: { $in: roleIds } }] : [])],
  }).populate('role', 'name slug permissions');

  return candidates.filter((user) => user.can('orders.view') && user.can('orders.notes')).map((user) => user._id);
}

/** @param note a saved OrderNote (document) */
export async function notifyNoteAdded(note) {
  const [order, author] = await Promise.all([
    Order.findById(note.order).select('numericId orderNumber customerName').lean(),
    note.user ? User.findById(note.user).select('name').lean() : null,
  ]);
  if (!order) return;

  const excerpt = limitText(String(note.body).replace(/\s+/g, ' ').trim(), EXCERPT_LENGTH);
  await deliver(
    await recipientIds(note.user ?? null),
    orderNoteNotification({ order, noteId: note.numericId ?? null, authorName: author?.name ?? 'Someone', excerpt })
  );
}