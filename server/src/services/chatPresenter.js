import { ChatAttachment } from '../models/ChatAttachment.js';
import { Order } from '../models/Order.js';
import { ensureNumericId } from '../models/plugins/numericId.js';
import { userInfo } from './chat.js';
import { decodeForEdit, initials, previewOf, segments } from './chatText.js';
import { IMAGE_MIMES } from './chatStorage.js';
import { ucfirst } from '../utils/text.js';

/** Turns chat documents into the JSON the mobile app consumes (port of ChatPresenter.php). */
const iso = (date) => (date ? new Date(date).toISOString() : null);
const statusText = (status) => ucfirst(String(status ?? '').replace(/_/g, ' '));

/** Direct chats show the other person's name, groups their own name. */
export function conversationName(conversation, participants, users, meId) {
  if (conversation.type === 'group') return conversation.name || 'Group';

  const other = participants.find((p) => String(p.user) !== String(meId));
  return (other && users.get(String(other.user))?.name) || 'Deleted user';
}

/** One row of the conversation list (an item of conversationsFor()). */
export function presentConversation({ conversation, participants, latest, unread, isMuted }, me, users) {
  const isGroup = conversation.type === 'group';
  const name = conversationName(conversation, participants, users, me._id);

  return {
    id: conversation.numericId,
    type: conversation.type,
    is_group: isGroup,
    name,
    initials: initials(name),
    members_count: participants.length,
    unread_count: unread,
    is_muted: isMuted,
    preview: previewOf({
      latest,
      isGroup,
      mine: Boolean(latest?.user) && String(latest.user) === String(me._id),
      senderName: latest?.user ? users.get(String(latest.user))?.name : null,
    }),
    last_message_at: iso(latest?.createdAt ?? conversation.lastMessageAt),
  };
}

/** @param messages lean ChatMessage documents, oldest -> newest */
export async function presentMessages(messages, me) {
  const live = messages.filter((m) => !m.deletedAt);
  const parsed = new Map(live.map((m) => [String(m._id), segments(m.body)]));

  const orderIds = me.can('orders.view')
    ? [...new Set([...parsed.values()].flat().filter((s) => s.type === 'order').map((s) => s.id))]
    : [];

  const [users, attachmentRows, orderRows, myId] = await Promise.all([
    userInfo(messages.map((m) => m.user)),
    live.length ? ChatAttachment.find({ message: { $in: live.map((m) => m._id) } }).sort({ numericId: 1 }).lean() : [],
    orderIds.length ? Order.find({ numericId: { $in: orderIds } }).select('numericId customerName status').lean() : [],
    ensureNumericId(me),
  ]);

  const attachments = new Map();
  for (const a of attachmentRows) {
    const key = String(a.message);
    if (!attachments.has(key)) attachments.set(key, []);
    attachments.get(key).push({ id: a.numericId, name: a.originalName, mime: a.mime ?? '', size: a.size ?? 0, is_image: IMAGE_MIMES.includes(a.mime) });
  }
  const orders = new Map(orderRows.map((o) => [o.numericId, o]));

  return messages.map((m) => {
    const deleted = Boolean(m.deletedAt);
    const mine = Boolean(m.user) && String(m.user) === String(me._id);
    const sender = m.user ? users.get(String(m.user)) : null;

    const parts = deleted
      ? []
      : parsed.get(String(m._id)).map((s) => {
          if (s.type === 'user') return { type: 'user', id: s.id, label: s.label, is_me: s.id === myId };
          if (s.type === 'order') {
            const order = orders.get(s.id);
            return {
              type: 'order',
              id: s.id,
              label: s.label,
              linkable: order !== undefined,
              status_label: order ? statusText(order.status) : null,
              customer_name: order?.customerName ?? null,
            };
          }
          return { type: 'text', value: s.value };
        });

    return {
      id: m.numericId,
      user_id: sender?.numericId ?? null,
      sender_name: sender?.name ?? 'Deleted user',
      is_mine: mine,
      is_deleted: deleted,
      edited: Boolean(m.editedAt) && !deleted,
      segments: parts,
      attachments: deleted ? [] : attachments.get(String(m._id)) ?? [],
      edit: mine && !deleted ? decodeForEdit(m.body) : null,
      created_at: iso(m.createdAt),
    };
  });
}