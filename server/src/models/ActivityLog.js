import mongoose from 'mongoose';
import { ACTIVITY_RETENTION_DAYS } from '../config/activityLog.js';

const { Schema } = mongoose;

const activityLogSchema = new Schema(
  {
    logName: { type: String, default: 'default' },
    event: { type: String, default: null },
    description: { type: String, default: '' },

    subjectType: { type: String, default: null },
    subjectId: { type: Schema.Types.ObjectId, default: null },
    /** Name of the record at the time of logging (survives deletes and renames). */
    subjectLabel: { type: String, default: null },

    causer: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    causerName: { type: String, default: null },

    /** { attributes, old, ip, ...custom details } */
    properties: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false }, minimize: false }
);

// TTL index: also serves "newest first" sorting. If you change the retention days later,
// drop the old index first: db.activitylogs.dropIndex('createdAt_1')
activityLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: ACTIVITY_RETENTION_DAYS * 24 * 60 * 60 });
activityLogSchema.index({ logName: 1, createdAt: -1 });
activityLogSchema.index({ causer: 1, createdAt: -1 });
activityLogSchema.index({ subjectType: 1, subjectId: 1, createdAt: -1 });

export const ActivityLog = mongoose.models.ActivityLog || mongoose.model('ActivityLog', activityLogSchema);