import { JOBS } from '../config/jobs.js';
import { deliverConversion } from '../services/conversions.js';
import { registerHandler } from '../services/jobQueue.js';
import { runHistoryCheck } from '../services/steadfast.js';
import { schedule } from '../services/scheduler.js';
import { pruneVisitorData } from '../services/visitorTracker.js';

/**
 * Every background job and scheduled task of the app lives here.
 *
 * Phase 8 adds the Laravel schedule, one handler plus one schedule() line each:
 *   sitemap:generate            daily            -> schedule({ name: 'sitemap.generate', dailyAt: '00:00' })
 *   orders:release-scheduled    every 5 min      -> schedule({ name: 'orders.release-scheduled', everyMinutes: 5 })
 *   steadfast:sync-payouts      hourly           -> schedule({ name: 'steadfast.sync-payouts', everyMinutes: 60 })
 *   visitors:prune              03:30            -> schedule({ name: 'visitors.prune', dailyAt: '03:30' })
 *   finance:generate-recurring  06:00            -> schedule({ name: 'finance.generate-recurring', dailyAt: '06:00' })
 *   activitylog:clean           (not needed: a TTL index deletes old entries)
 */
export function registerJobs() {
  registerHandler(JOBS.CONVERSION_DELIVER, ({ rowId }) => deliverConversion(rowId));
  registerHandler(JOBS.STEADFAST_HISTORY_CHECK, ({ orderId }) => runHistoryCheck(orderId));

  // visitors:prune, every day at 03:30 Dhaka time (keeps 180 days of page views; sessions are kept).
  registerHandler(JOBS.VISITORS_PRUNE, ({ days } = {}) => pruneVisitorData({ days }));
  schedule({ name: JOBS.VISITORS_PRUNE, dailyAt: '03:30' });
}