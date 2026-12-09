import os from 'node:os';
import { Job } from '../models/Job.js';

/**
 * Durable background queue stored in MongoDB (replacement for Laravel's database queue).
 *
 *   registerHandler('conversion.deliver', async (payload, job) => { ... });
 *   await enqueue('conversion.deliver', { rowId }, { delayMs: 0, maxAttempts: 4 });
 *
 * A handler that throws is retried after job.backoffMs[attempt - 1] (10s, 30s, 90s by default).
 *   - throw new RetryLater(ms)       retry after a specific delay
 *   - throw new PermanentFailure(..) stop retrying at once
 * A job that is still "running" after LOCK_TIMEOUT_MS (worker crashed) is picked up again.
 */

const LOCK_TIMEOUT_MS = 5 * 60 * 1000;
const FALLBACK_BACKOFF_MS = 30_000;
const workerId = `${os.hostname()}:${process.pid}`;

const handlers = new Map();

export class RetryLater extends Error {
  constructor(delayMs, message = 'Retry later') {
    super(message);
    this.name = 'RetryLater';
    this.delayMs = delayMs;
  }
}

export class PermanentFailure extends Error {
  constructor(message) {
    super(message);
    this.name = 'PermanentFailure';
  }
}

export function registerHandler(name, handler) {
  if (handlers.has(name)) throw new Error(`Job handler already registered: ${name}`);
  handlers.set(name, handler);
}

export const hasHandler = (name) => handlers.has(name);

/**
 * Adds a job. Resolves the stored job document.
 * Only the job's own data should go in `payload` (ids, not whole documents).
 */
export function enqueue(name, payload = {}, { delayMs = 0, maxAttempts, backoffMs } = {}) {
  return Job.create({
    name,
    payload,
    runAt: new Date(Date.now() + Math.max(0, delayMs)),
    ...(maxAttempts ? { maxAttempts } : {}),
    ...(backoffMs ? { backoffMs } : {}),
  });
}

/* ----------------------------------------- worker ----------------------------------------- */

function claim() {
  const now = new Date();

  return Job.findOneAndUpdate(
    {
      $or: [
        { status: 'pending', runAt: { $lte: now } },
        { status: 'running', lockedAt: { $lt: new Date(now.getTime() - LOCK_TIMEOUT_MS) } },
      ],
    },
    { $set: { status: 'running', lockedAt: now, lockedBy: workerId }, $inc: { attempts: 1 } },
    { sort: { runAt: 1 }, new: true }
  ).lean();
}

const messageOf = (err) => String(err?.message ?? err).slice(0, 1000);

function markDone(job) {
  return Job.updateOne(
    { _id: job._id },
    { $set: { status: 'done', finishedAt: new Date(), lastError: null, lockedAt: null, lockedBy: null } }
  );
}

function markFailedOrRetry(job, err) {
  const permanent = err instanceof PermanentFailure || err?.retryable === false;
  const exhausted = job.attempts >= job.maxAttempts;

  if (permanent || exhausted) {
    console.error(`Job failed permanently: ${job.name} (${job._id}) after ${job.attempts} attempt(s): ${messageOf(err)}`);
    return Job.updateOne(
      { _id: job._id },
      { $set: { status: 'failed', finishedAt: new Date(), lastError: messageOf(err), lockedAt: null, lockedBy: null } }
    );
  }

  const backoff = job.backoffMs?.length ? job.backoffMs : [FALLBACK_BACKOFF_MS];
  const delay = err instanceof RetryLater ? err.delayMs : backoff[Math.min(job.attempts - 1, backoff.length - 1)];

  if (!(err instanceof RetryLater)) {
    console.warn(`Job will retry: ${job.name} (${job._id}) attempt ${job.attempts}/${job.maxAttempts}: ${messageOf(err)}`);
  }

  return Job.updateOne(
    { _id: job._id },
    {
      $set: {
        status: 'pending',
        runAt: new Date(Date.now() + delay),
        lastError: messageOf(err),
        lockedAt: null,
        lockedBy: null,
      },
    }
  );
}

async function execute(job) {
  let failure = null;

  try {
    const handler = handlers.get(job.name);
    if (!handler) throw new PermanentFailure(`No handler registered for job "${job.name}"`);
    if (job.attempts > job.maxAttempts) throw new PermanentFailure('Gave up: the worker crashed too many times on this job');

    await handler(job.payload ?? {}, job);
  } catch (err) {
    failure = err;
  }

  try {
    if (failure) await markFailedOrRetry(job, failure);
    else await markDone(job);
  } catch (err) {
    // The job stays "running" and is picked up again after LOCK_TIMEOUT_MS.
    console.error(`Could not save the result of job ${job.name} (${job._id}):`, err.message);
  }
}

let timer = null;
let stopping = false;
let active = 0;

export function startWorker({ concurrency = 3, pollMs = 2000 } = {}) {
  if (timer) return;
  stopping = false;

  const loop = async () => {
    try {
      while (!stopping && active < concurrency) {
        // eslint-disable-next-line no-await-in-loop
        const job = await claim();
        if (!job) break;

        active += 1;
        execute(job).finally(() => {
          active -= 1;
        });
      }
    } catch (err) {
      console.warn('Job queue poll failed:', err.message);
    }

    if (!stopping) timer = setTimeout(loop, pollMs);
  };

  timer = setTimeout(loop, 0);
  console.log(`Job worker started (concurrency ${concurrency})`);
}

/** Stops taking new jobs and waits (up to timeoutMs) for running ones to finish. */
export async function stopWorker({ timeoutMs = 7000 } = {}) {
  stopping = true;
  if (timer) clearTimeout(timer);
  timer = null;

  const started = Date.now();
  while (active > 0 && Date.now() - started < timeoutMs) {
    // eslint-disable-next-line no-await-in-loop
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}