const SECRET_KEY = /token|secret|password|authorization/i;

const isPlainObject = (value) => value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;

/** Payloads are stored exactly as sent, and the TikTok one holds the access token: never show secrets. */
function redact(value) {
  if (Array.isArray(value)) return value.map(redact);
  if (!isPlainObject(value)) return value;

  return Object.fromEntries(
    Object.entries(value).map(([key, inner]) => [key, SECRET_KEY.test(key) ? '[redacted]' : redact(inner)])
  );
}

function presentOrder(order) {
  if (!order || typeof order !== 'object' || !order._id) return null;

  return {
    id: String(order._id),
    numericId: order.numericId ?? null,
    orderNumber: order.orderNumber ?? null,
    customerName: order.customerName ?? null,
  };
}

/** One row of the events table (no payloads, they can be large). */
export function presentEvent(row) {
  return {
    id: String(row._id),
    platform: row.platform ?? 'facebook',
    eventName: row.eventName,
    eventId: row.eventId,
    status: row.status,
    attempts: row.attempts ?? 0,
    httpStatus: row.httpStatus ?? null,
    errorMessage: row.errorMessage ?? null,
    pixelId: row.pixelId ?? null,
    order: presentOrder(row.order),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** The detail view: the row plus the request and response payloads. */
export function presentEventDetail(row) {
  return {
    ...presentEvent(row),
    requestPayload: redact(row.requestPayload ?? null),
    responsePayload: redact(row.responsePayload ?? null),
  };
}