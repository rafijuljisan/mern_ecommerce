import { JOBS } from '../../config/jobs.js';
import { FbCapiEvent } from '../../models/FbCapiEvent.js';
import { Job } from '../../models/Job.js';
import { Order } from '../../models/Order.js';
import { scheduleDelivery } from '../../services/conversions.js';
import { ApiError } from '../../utils/ApiError.js';
import { dhakaBounds } from '../../utils/dhaka.js';
import { escapeRegex } from '../../utils/escapeRegex.js';
import { buildMeta } from '../../utils/pagination.js';
import { presentEvent, presentEventDetail } from './conversions.presenter.js';

const ORDER_FIELDS = 'orderNumber customerName numericId';
const SEARCH_ORDER_LIMIT = 500;
const RESENDABLE_STATUSES = ['failed', 'pending'];
const RESEND_FAILED_LIMIT = 1000;

/** YYYY-MM-DD in Dhaka (en-CA formats dates that way). */
const dhakaToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date());

async function buildFilter(q) {
  const filter = {};

  if (q.status) filter.status = q.status;
  if (q.platform) filter.platform = q.platform;
  if (q.eventName) filter.eventName = q.eventName;

  const bounds = dhakaBounds(q.from, q.to);
  if (bounds.from || bounds.to) {
    filter.createdAt = {
      ...(bounds.from ? { $gte: bounds.from } : {}),
      ...(bounds.to ? { $lte: bounds.to } : {}),
    };
  }

  if (q.search) {
    const rx = new RegExp(escapeRegex(q.search), 'i');
    const orders = await Order.find({
      $or: [{ orderNumber: rx }, { customerName: rx }, { customerEmail: rx }, { customerPhone: rx }],
    })
      .select('_id')
      .limit(SEARCH_ORDER_LIMIT)
      .lean();

    filter.$or = [{ eventId: rx }, { order: { $in: orders.map((order) => order._id) } }];
  }

  return filter;
}

export async function list(q) {
  const filter = await buildFilter(q);

  const [rows, total] = await Promise.all([
    FbCapiEvent.find(filter)
      .select('-requestPayload -responsePayload')
      .sort({ createdAt: -1, _id: -1 })
      .skip((q.page - 1) * q.limit)
      .limit(q.limit)
      .populate('order', ORDER_FIELDS)
      .lean(),
    FbCapiEvent.countDocuments(filter),
  ]);

  return { items: rows.map(presentEvent), meta: buildMeta(q.page, q.limit, total) };
}

/** Header cards and the event-type dropdown. Always global, never filtered. */
export async function summary() {
  const today = dhakaToday();
  const bounds = dhakaBounds(today, today);

  const [byStatus, todayCount, eventNames] = await Promise.all([
    FbCapiEvent.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    FbCapiEvent.countDocuments({
      createdAt: {
        ...(bounds.from ? { $gte: bounds.from } : {}),
        ...(bounds.to ? { $lte: bounds.to } : {}),
      },
    }),
    FbCapiEvent.distinct('eventName'),
  ]);

  const counts = Object.fromEntries(byStatus.map(({ _id, count }) => [_id, count]));

  return {
    stats: {
      total: byStatus.reduce((sum, { count }) => sum + count, 0),
      sent: counts.sent ?? 0,
      pending: counts.pending ?? 0,
      failed: counts.failed ?? 0,
      today: todayCount,
    },
    eventNames: eventNames.filter(Boolean).sort(),
  };
}

export async function getById(id) {
  const row = await FbCapiEvent.findById(id).populate('order', ORDER_FIELDS).lean();
  if (!row) throw ApiError.notFound('Event not found.');

  return presentEventDetail(row);
}

/**
 * Re-queues events for delivery. Only failed / pending events qualify, and never one that still has a
 * delivery job queued or running (a "failed" row can be waiting for its next automatic retry).
 * Attempts restart at 0 so the event gets a full set of retries again.
 */
async function requeue(ids) {
  if (ids.length === 0) return { requeued: 0, skipped: 0 };

  const eligible = await FbCapiEvent.find({ _id: { $in: ids }, status: { $in: RESENDABLE_STATUSES } })
    .select('_id')
    .lean();
  const eligibleIds = eligible.map((row) => String(row._id));

  const busy = new Set(
    eligibleIds.length
      ? await Job.distinct('payload.rowId', {
          name: JOBS.CONVERSION_DELIVER,
          status: { $in: ['pending', 'running'] },
          'payload.rowId': { $in: eligibleIds },
        })
      : []
  );
  const todo = eligibleIds.filter((id) => !busy.has(id));

  if (todo.length > 0) {
    await FbCapiEvent.updateMany(
      { _id: { $in: todo } },
      { $set: { status: 'pending', errorMessage: null, attempts: 0 } }
    );
    todo.forEach((id) => scheduleDelivery(id));
  }

  return { requeued: todo.length, skipped: ids.length - todo.length };
}

export const resend = (ids) => requeue(ids);

/** Every failed event, newest first, up to RESEND_FAILED_LIMIT per call. */
export async function resendFailed() {
  const rows = await FbCapiEvent.find({ status: 'failed' })
    .select('_id')
    .sort({ createdAt: -1 })
    .limit(RESEND_FAILED_LIMIT + 1)
    .lean();

  const hasMore = rows.length > RESEND_FAILED_LIMIT;
  const result = await requeue(rows.slice(0, RESEND_FAILED_LIMIT).map((row) => String(row._id)));

  return { ...result, hasMore };
}