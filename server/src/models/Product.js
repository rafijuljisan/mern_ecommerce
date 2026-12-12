import mongoose from 'mongoose';
import { numericIdPlugin } from './plugins/numericId.js';
import { moneySetter } from '../utils/money.js';
import { activityLogPlugin } from './plugins/activityLog.js';

const { Schema } = mongoose;

const money = (extra = {}) => ({ type: Number, min: 0, set: moneySetter, ...extra });

const variantSchema = new Schema({
  sku: { type: String, required: true, trim: true, maxlength: 100 },
  title: { type: String, trim: true, maxlength: 255, default: null },
  attributeName: { type: String, required: true, trim: true, maxlength: 100 },
  attributeValue: { type: String, required: true, trim: true, maxlength: 255 },
  priceAdjustment: { type: Number, default: 0, set: moneySetter },
  priceOverride: money({ default: null }),
  stockQuantity: { type: Number, default: 0 },
  trackStock: { type: Boolean, default: true },
  sortOrder: { type: Number, default: 0 },
  imageFile: { type: String, default: null },
});

const imageSchema = new Schema(
  {
    file: { type: String, required: true },
    alt: { type: String, trim: true, maxlength: 255, default: '' },
    sortOrder: { type: Number, default: 0 },
    isPrimary: { type: Boolean, default: false },
  },
  { _id: false }
);

const attributeSchema = new Schema(
  {
    key: { type: String, required: true, trim: true, maxlength: 100 },
    value: { type: String, required: true, trim: true, maxlength: 255 },
    sortOrder: { type: Number, default: 0 },
  },
  { _id: false }
);

const faqSchema = new Schema({
  question: { type: String, required: true, trim: true, maxlength: 255 },
  answer: { type: String, required: true, trim: true },
  sortOrder: { type: Number, default: 0 },
  libraryId: { type: Schema.Types.ObjectId, default: null }, // FaqLibrary entry it was copied from
});

const productSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 255 },
    slug: { type: String, required: true, unique: true, trim: true, maxlength: 255 },

    category: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    categories: [{ type: Schema.Types.ObjectId, ref: 'Category' }], // additional categories (category_product pivot)
    tags: { type: [String], default: [], index: true },

    basePrice: money({ required: true }),
    discountPrice: money({ default: null }),
    flash: {
      enabled: { type: Boolean, default: false },
      price: money({ default: null }),
      startsAt: { type: Date, default: null },
      endsAt: { type: Date, default: null },
    },

    isFreeShipping: { type: Boolean, default: false },
    weightGrams: { type: Number, min: 0, default: null },

    shortDescription: { type: String, trim: true },
    description: { type: String }, // HTML from the rich text editor

    metaTitle: { type: String, trim: true, maxlength: 255 },
    metaDescription: { type: String, trim: true },
    metaKeywords: { type: String, trim: true },
    ogImage: { type: String, default: null },

    isActive: { type: Boolean, default: true },
    hasLandingPage: { type: Boolean, default: false },
    status: { type: String, enum: ['draft', 'published', 'archived'], default: 'published' },
    isFeatured: { type: Boolean, default: false },

    stockQuantity: { type: Number, default: 0 }, // derived from variants when the product has any
    lowStockThreshold: { type: Number, min: 0, default: 5 },
    trackStock: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },

    attributes: { type: [attributeSchema], default: [] },
    variants: { type: [variantSchema], default: [] },
    images: { type: [imageSchema], default: [] },
    faqs: { type: [faqSchema], default: [] },

    // Denormalised from the approved ProductReviews (kept by modules/reviews). Do not edit by hand.
    rating: {
      average: { type: Number, min: 0, max: 5, default: 0 },
      count: { type: Number, min: 0, default: 0 },
    },

    legacyId: { type: Number, index: true, sparse: true },
  },
  { timestamps: true }
);

productSchema.index({ isActive: 1, status: 1, isFeatured: -1, sortOrder: 1 });
productSchema.index({ createdAt: -1 });
// Variant SKUs are globally unique. The partial filter ignores products without variants.
productSchema.index(
  { 'variants.sku': 1 },
  { unique: true, partialFilterExpression: { 'variants.sku': { $exists: true } } }
);

// Products with variants keep a derived total so list filters (low/out of stock) stay simple.
productSchema.pre('save', function deriveStock(next) {
  if (this.variants.length) {
    this.stockQuantity = this.variants.reduce(
      (sum, v) => (v.trackStock ? sum + Math.max(0, v.stockQuantity) : sum),
      0
    );
  }
  next();
});

productSchema.plugin(activityLogPlugin, {
  logName: 'product',
  logOnly: ['name', 'basePrice', 'discountPrice', 'stockQuantity', 'status', 'category', 'isActive', 'isFeatured'],
});

productSchema.plugin(numericIdPlugin);

export const Product = mongoose.model('Product', productSchema);
