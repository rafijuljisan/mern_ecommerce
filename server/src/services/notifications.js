import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import { limitText } from '../utils/text.js';
import { pushToUser } from './pushNotifications.js';

/**
 * Port of Laravel's notification classes (NewOrder, OrderNoteAdded, ReturnRequest, CourierNote,
 * ChatMessage). Each builder returns { database, fcm }:
 *   database - the bell entry payload (null = no bell entry), the same keys Laravel stored
 *   fcm      - { title, body, data } for the push (null = no push)
 * Order and conversation ids are the INTEGER ids the mobile app understands (numericId).
 */
const numberOf = (order) => order.orderNumber ?? order.numericId;
const idOf = (order) => order.numericId ?? null;
const cut = (text, max) => Array.from(text).slice(0, max).join(''); // PHP mb_substr
const wholeMoney = (value) => Number(value ?? 0).toLocaleString('en-US', { maximumFractionDigits: 0 }); // number_format($n, 0)

export function newOrderNotification(order) {
  return {
    database: {
      order_id: idOf(order),
      order_number: order.orderNumber ?? null,
      customer_name: order.customerName,
      total: Number(order.total),
      message: `New order #${order.orderNumber} from ${order.customerName}`,
      type: 'new_order',
    },
    fcm: {
      title: `New order #${order.orderNumber}`,
      body: `${order.customerName} · ৳${wholeMoney(order.total)}`,
      data: { type: 'new_order', order_id: idOf(order) },
    },
  };
}

export function orderNoteNotification({ order, noteId, authorName, excerpt }) {
  const number = String(numberOf(order));
  return {
    database: {
      order_id: idOf(order),
      order_number: number,
      note_id: noteId,
      author_name: authorName,
      excerpt,
      message: `${authorName} added a note on order #${number}`,
      type: 'order_note',
    },
    fcm: {
      title: `Note on order #${number}`,
      body: `${authorName}: ${excerpt}`,
      data: { type: 'order_note', order_id: idOf(order), note_id: noteId },
    },
  };
}

const RETURN_HEADLINES = {
  pending: 'Return requested',
  approved: 'Return approved',
  processing: 'Return in progress',
  completed: 'Return completed',
  cancelled: 'Return cancelled',
};

export function returnRequestNotification(order, request) {
  const number = numberOf(order);
  const status = String(request.status ?? '').toLowerCase();
  const headline = RETURN_HEADLINES[status] ?? 'Return request updated';
  const reason = String(request.reason ?? '').trim();

  return {
    database: {
      order_id: idOf(order),
      order_number: order.orderNumber ?? null,
      customer_name: order.customerName,
      return_request_id: request.id ?? null,
      return_status: status,
      message: `${headline} for order #${number} (${order.customerName})`,
      excerpt: reason !== '' ? limitText(reason, 200) : null,
      type: 'return_request',
    },
    fcm: {
      title: `${headline} · #${number}`,
      body: `${order.customerName}${reason !== '' ? ` · ${cut(reason, 80)}` : ''}`,
      data: { type: 'return_request', order_id: idOf(order) },
    },
  };
}

export function courierNoteNotification(order, note, isRiderNote = false) {
  const number = numberOf(order);
  const headline = isRiderNote ? 'Rider note' : 'Courier update';

  return {
    database: {
      order_id: idOf(order),
      order_number: order.orderNumber ?? null,
      customer_name: order.customerName,
      message: `${headline} on order #${number} (${order.customerName})`,
      excerpt: limitText(String(note), 200),
      type: 'courier_note',
    },
    fcm: {
      title: `${headline} · #${number}`,
      body: limitText(String(note), 120),
      data: { type: 'courier_note', order_id: idOf(order) },
    },
  };
}

/**
 * Team chat alert (used by Phase 4). kind: 'mention' (bell + push) | 'direct' | 'group' (push only,
 * chat shows its own unread badge). canOpen=false hides the conversation id (the person cannot open it).
 */
export function chatMessageNotification({ conversationId, messageId, senderName, groupLabel = '', excerpt, kind, canOpen = true }) {
  const title =
    { mention: `${senderName} mentioned you${groupLabel !== '' ? ` · ${groupLabel}` : ''}`, group: `${senderName} · ${groupLabel}` }[kind] ?? senderName;

  return {
    database:
      kind === 'mention'
        ? {
            type: 'chat_mention',
            conversation_id: canOpen ? conversationId : null,
            message_id: messageId,
            sender_name: senderName,
            message: `${senderName} mentioned you${groupLabel !== '' ? ` in ${groupLabel}` : ''}`,
            excerpt: limitText(excerpt, 200),
          }
        : null,
    fcm: {
      title,
      body: limitText(excerpt, 120),
      data: { type: `chat_${kind}`, conversation_id: canOpen ? conversationId : 0, message_id: messageId },
    },
  };
}

/* ------------------------------------- delivery ------------------------------------- */

/** Ids of every super admin (Laravel: User::where('is_admin', true)), optionally without one person. */
export async function adminIds(exceptUserId = null) {
  const rows = await User.find({ isAdmin: true, ...(exceptUserId ? { _id: { $ne: exceptUserId } } : {}) })
    .select('_id')
    .lean();
  return rows.map((user) => user._id);
}

/**
 * Stores the bell entry for every recipient (awaited, cheap) and sends the push in the background, so a
 * slow FCM never holds up the caller. Never throws.
 */
export async function deliver(userIds, definition) {
  const ids = [...new Set(userIds.map(String))];
  if (!ids.length) return;

  if (definition.database) {
    try {
      await Notification.insertMany(
        ids.map((id) => ({ notifiable: id, data: definition.database })),
        { ordered: false }
      );
    } catch (err) {
      console.warn('In-app notification not stored:', err.message);
    }
  }

  if (definition.fcm) {
    setImmediate(() => {
      Promise.all(ids.map((id) => pushToUser(id, definition.fcm))).catch(() => {});
    });
  }
}