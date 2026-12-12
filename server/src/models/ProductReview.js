import mongoose from 'mongoose';
import { activityLogPlugin } from './plugins/activityLog.js';

const { Schema } = mongoose;

export const MAX_REVIEW_PHOTOS = 5;

const photoSchema = new Schema({ file: { type: String, required: true } }, { _id: false });

const reviewSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true }, // null: guest or admin-created

    reviewerName: { type: String, required: true, trim: true, maxlength: 100 },
    reviewerEmail: { type: String, trim: true, lowercase: true, maxlength: 150, default: null },
    avatar: { type: String, default: null }, // image reference, e.g. "avatars/<32 hex>"

    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      validate: { validator: Number.isInteger, message: 'Rating must be a whole number' },
    },
    title: { type: String, trim: true, maxlength: 150, default: null },
    body: { type: String, trim: true, maxlength: 2000, default: null },

    photos: {
      type: [photoSchema],
      default: [],
      validate: { validator: (list) => list.length <= MAX_REVIEW_PHOTOS, message: `At most ${MAX_REVIEW_PHOTOS} photos` },
    },

    isApproved: { type: Boolean, default: false, index: true },
    isVerifiedPurchase: { type: Boolean, default: false },

    ip: { type: String, default: null, select: false }, // spam tracing for public submissions; never exposed
    legacyId: { type: Number, index: true, sparse: true }, // product_reviews.id from the Laravel DB
  },
  { timestamps: true }
);

reviewSchema.index({ product: 1, isApproved: 1, createdAt: -1 });
reviewSchema.index({ isApproved: 1, createdAt: -1 });

reviewSchema.plugin(activityLogPlugin, {
  logName: 'review',
  logOnly: ['rating', 'isApproved', 'isVerifiedPurchase'],
  labelKeys: ['reviewerName', 'title'],
});

export const ProductReview = mongoose.model('ProductReview', reviewSchema);
