import mongoose from 'mongoose';

const { Schema } = mongoose;

const FINISHED_JOB_TTL_DAYS = 14;

const jobSchema = new Schema(
  {
    name: { type: String, required: true },
    payload: { type: Schema.Types.Mixed, default: {} },
    status: { type: String, enum: ['pending', 'running', 'done', 'failed'], default: 'pending' },
    runAt: { type: Date, default: Date.now },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 4 },
    backoffMs: { type: [Number], default: [10_000, 30_000, 90_000] },
    lockedAt: { type: Date, default: null },
    lockedBy: { type: String, default: null },
    lastError: { type: String, default: null },
    finishedAt: { type: Date, default: null },
  },
  { timestamps: true, minimize: false }
);

// What the worker polls for.
jobSchema.index({ status: 1, runAt: 1 });
// Overlap check of the scheduler and failed-job lookups.
jobSchema.index({ name: 1, status: 1 });
// Done and failed jobs delete themselves (the TTL ignores documents without finishedAt).
jobSchema.index({ finishedAt: 1 }, { expireAfterSeconds: FINISHED_JOB_TTL_DAYS * 24 * 60 * 60 });

export const Job = mongoose.models.Job || mongoose.model('Job', jobSchema);