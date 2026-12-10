/** Pulls an integer out of the stored payload (migrated rows may hold strings). */
export const toInt = (value) => {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? n : null;
};

/** The integer order id stored in a bell entry's payload, or null. */
export const orderIdOf = (row) => toInt(row?.data?.order_id);

/**
 * One bell entry for the web admin (camelCase, like the other admin endpoints).
 * `orderRefs` maps integer order id -> the id the admin order page uses in its URL.
 */
export function presentNotification(row, orderRefs = new Map()) {
  const data = row.data && typeof row.data === 'object' && !Array.isArray(row.data) ? row.data : {};
  const orderId = toInt(data.order_id);
  const total = data.total === undefined || data.total === null ? null : Number(data.total);

  return {
    id: row.uuid,
    type: data.type ?? 'general',
    message: data.message ?? 'Notification',
    excerpt: data.excerpt ?? null,
    orderId,
    orderRef: orderId === null ? null : (orderRefs.get(orderId) ?? null),
    orderNumber: data.order_number ?? null,
    customerName: data.customer_name ?? null,
    conversationId: toInt(data.conversation_id),
    total: Number.isFinite(total) ? total : null,
    isRead: Boolean(row.readAt),
    readAt: row.readAt ?? null,
    createdAt: row.createdAt,
  };
}