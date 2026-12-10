import mongoose from 'mongoose';

const { Schema } = mongoose;

// Storefront searches: powers "recent searches" and "popular searches".
const searchLogSchema = new Schema(
  {
    query: { type: String, required: true, maxlength: 150 },
    queryNormalized: { type: String, required: true, maxlength: 150 },
    user: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    visitorKey: { type: String, default: null },
    resultsCount: { type: Number, default: 0 },
    createdAt: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

searchLogSchema.index({ queryNormalized: 1, createdAt: -1 });
searchLogSchema.index({ visitorKey: 1, createdAt: -1 });
searchLogSchema.index({ user: 1, createdAt: -1 });

export const SearchLog = mongoose.models.SearchLog || mongoose.model('SearchLog', searchLogSchema);