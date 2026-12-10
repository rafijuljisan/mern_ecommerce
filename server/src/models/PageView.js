import mongoose from 'mongoose';

const { Schema } = mongoose;

// One row per page view. Old rows are deleted by the visitors.prune job; sessions are kept.
const pageViewSchema = new Schema(
  {
    visitSession: { type: Schema.Types.ObjectId, ref: 'VisitSession', required: true, index: true },
    visitorKey: { type: String, required: true },
    path: { type: String, required: true, maxlength: 255 },
    title: { type: String, maxlength: 160, default: null },
    createdAt: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

pageViewSchema.index({ createdAt: 1, visitorKey: 1 });
pageViewSchema.index({ createdAt: 1, path: 1 });

export const PageView = mongoose.models.PageView || mongoose.model('PageView', pageViewSchema);