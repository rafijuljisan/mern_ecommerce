import mongoose from 'mongoose';

const { Schema } = mongoose;

// One row per visit. A visit ends after 30 minutes without activity.
const visitSessionSchema = new Schema(
  {
    sessionKey: { type: String, required: true, unique: true },
    visitorKey: { type: String, required: true, index: true },
    source: { type: String, maxlength: 60, default: 'Direct' },
    medium: { type: String, maxlength: 20, default: 'direct' },
    referrerHost: { type: String, maxlength: 120, default: null },
    landingPath: { type: String, maxlength: 255, default: null },
    currentPath: { type: String, maxlength: 255, default: null },
    device: { type: String, maxlength: 10, default: 'desktop' },
    browser: { type: String, maxlength: 40, default: 'Other' },
    os: { type: String, maxlength: 20, default: 'Other' },
    country: { type: String, maxlength: 2, default: null },
    city: { type: String, maxlength: 80, default: null },
    pageViews: { type: Number, default: 0 },
    startedAt: { type: Date, required: true, index: true },
    lastSeenAt: { type: Date, required: true, index: true },
  },
  { versionKey: false }
);

export const VisitSession = mongoose.models.VisitSession || mongoose.model('VisitSession', visitSessionSchema);