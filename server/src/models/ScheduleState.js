import mongoose from 'mongoose';

const { Schema } = mongoose;

/** When each scheduled task last ran. Shared by all server instances, so a task runs once. */
const scheduleStateSchema = new Schema(
  {
    name: { type: String, required: true, unique: true },
    lastRunAt: { type: Date, required: true },
  },
  { timestamps: true }
);

export const ScheduleState = mongoose.models.ScheduleState || mongoose.model('ScheduleState', scheduleStateSchema);