import { AtSign, Info, MessageSquare, ShoppingBag, Truck, Undo2 } from 'lucide-react';

const orderTarget = (notification) => (notification.orderRef ? `/orders/${notification.orderRef}` : null);

/**
 * One entry per notification type the server can create.
 *   icon   - shown in the bell
 *   target - where a click goes (null = stay here, just mark as read)
 * Add a new type here and the bell picks it up.
 */
export const NOTIFICATION_TYPES = {
  new_order: { icon: ShoppingBag, target: orderTarget },
  order_note: { icon: MessageSquare, target: orderTarget },
  return_request: { icon: Undo2, target: orderTarget },
  courier_note: { icon: Truck, target: orderTarget },
  // The web admin has no chat page yet. When it does: (n) => (n.conversationId ? `/chat?c=${n.conversationId}` : null)
  chat_mention: { icon: AtSign, target: () => null },
};

const FALLBACK_TYPE = { icon: Info, target: () => null };

export const iconForNotification = (notification) => (NOTIFICATION_TYPES[notification.type] ?? FALLBACK_TYPE).icon;

export const targetForNotification = (notification) => (NOTIFICATION_TYPES[notification.type] ?? FALLBACK_TYPE).target(notification);