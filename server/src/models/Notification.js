import crypto from 'node:crypto';
import mongoose from 'mongoose';

const { Schema } = mongoose;

/**
 * One entry of an admin's in-app bell (Laravel's `notifications` table). `uuid` is the id the mobile app
 * uses (migrated rows keep their original Laravel uuid). `data` holds the same payload Laravel stored,
 * with INTEGER order / conversation ids, so old and new rows look identical to the app.
 */
const notificationSchema = new Schema(
  {
    uuid: { type: String, default: () => crypto.randomUUID(), unique: true },
    notifiable: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    data: { type: Schema.Types.Mixed, default: {} },
    readAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

notificationSchema.index({ notifiable: 1, createdAt: -1 });
notificationSchema.index({ notifiable: 1, readAt: 1 });

export const Notification = mongoose.model('Notification', notificationSchema);