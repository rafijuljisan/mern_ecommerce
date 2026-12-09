import { CourierTrackingEvent } from '../models/CourierTrackingEvent.js';

const isRiderNote = (message) => String(message ?? '').toLowerCase().startsWith('rider note');

/** Map(orderId string -> latest_tracking object) for the orders list (one query, no N+1). */
export async function latestTrackingFor(orderIds) {
  if (!orderIds.length) return new Map();

  const rows = await CourierTrackingEvent.aggregate([
    { $match: { order: { $in: orderIds } } },
    { $sort: { eventAt: -1, _id: -1 } },
    { $group: { _id: '$order', event: { $first: '$$ROOT' } } },
  ]);

  return new Map(
    rows.map(({ _id, event }) => [
      String(_id),
      {
        message: event.message,
        status: event.derivedStatus ?? null,
        is_rider_note: isRiderNote(event.message),
        event_at: event.eventAt ? new Date(event.eventAt).toISOString() : null,
      },
    ])
  );
}