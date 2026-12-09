import { Job } from '../models/Job.js';
import { ScheduleState } from '../models/ScheduleState.js';
import { enqueue, hasHandler } from './jobQueue.js';

/**
 * Replacement for Laravel's Schedule::command(...). A due task is added to the job queue
 * (so it gets retries, crash recovery and its own log), under the same name as the task.
 *
 *   schedule({ name: 'orders.release-scheduled', everyMinutes: 5 });
 *   schedule({ name: 'finance.generate-recurring', dailyAt: '06:00' });   // Dhaka time
 *
 * Safe with several server instances: the "last run" is claimed atomically in MongoDB.
 * A task never starts while the previous run of it is still queued or running.
 */

const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000; // Asia/Dhaka is UTC+6 all year (no daylight saving)
const TICK_MS = 30_000;

const tasks = new Map();
let timer = null;
let ticking = false;

export function schedule({ name, everyMinutes, dailyAt, payload = {}, maxAttempts = 1 }) {
  if (!name) throw new Error('A scheduled task needs a name');
  if (tasks.has(name)) throw new Error(`Scheduled task already defined: ${name}`);

  const hasEvery = Number.isFinite(everyMinutes) && everyMinutes > 0;
  const hasDaily = typeof dailyAt === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(dailyAt);
  if (hasEvery === hasDaily) {
    throw new Error(`Task "${name}": set exactly one of everyMinutes or dailyAt ("HH:MM", Dhaka time)`);
  }

  tasks.set(name, { name, everyMinutes, dailyAt, payload, maxAttempts });
}

/** First HH:MM (Dhaka) strictly after `after`. */
function nextDailyAt(after, hhmm) {
  const [hours, minutes] = hhmm.split(':').map(Number);
  const shifted = new Date(after.getTime() + DHAKA_OFFSET_MS);
  const candidate = new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate(), hours, minutes));

  if (candidate <= shifted) candidate.setUTCDate(candidate.getUTCDate() + 1);
  return new Date(candidate.getTime() - DHAKA_OFFSET_MS);
}

function nextDue(task, lastRunAt) {
  return task.everyMinutes ? new Date(lastRunAt.getTime() + task.everyMinutes * 60_000) : nextDailyAt(lastRunAt, task.dailyAt);
}

async function runIfDue(task, now) {
  const state = await ScheduleState.findOne({ name: task.name }).lean();

  // First boot of this task: start counting from now (no catch-up run, like Laravel).
  if (!state) {
    try {
      await ScheduleState.create({ name: task.name, lastRunAt: now });
    } catch (err) {
      if (err?.code !== 11000) throw err; // another instance created it first
    }
    return;
  }

  if (nextDue(task, state.lastRunAt) > now) return;

  // Only one instance wins this update.
  const claimed = await ScheduleState.findOneAndUpdate({ name: task.name, lastRunAt: state.lastRunAt }, { $set: { lastRunAt: now } });
  if (!claimed) return;

  if (await Job.exists({ name: task.name, status: { $in: ['pending', 'running'] } })) return; // without overlapping

  await enqueue(task.name, task.payload, { maxAttempts: task.maxAttempts });
}

async function tick() {
  if (ticking) return;
  ticking = true;

  try {
    const now = new Date();
    for (const task of tasks.values()) {
      try {
        // eslint-disable-next-line no-await-in-loop
        await runIfDue(task, now);
      } catch (err) {
        console.warn(`Scheduler: task "${task.name}" skipped:`, err.message);
      }
    }
  } finally {
    ticking = false;
  }
}

export function startScheduler({ intervalMs = TICK_MS } = {}) {
  if (timer) return;

  for (const task of tasks.values()) {
    if (!hasHandler(task.name)) console.warn(`Scheduler: no job handler registered for task "${task.name}"`);
  }

  timer = setInterval(tick, intervalMs);
  tick();
  console.log(`Scheduler started (${tasks.size} task${tasks.size === 1 ? '' : 's'})`);
}

export function stopScheduler() {
  if (timer) clearInterval(timer);
  timer = null;
}