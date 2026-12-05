import mongoose from 'mongoose';

const categorySchema = new mongoose.Schema(
  {
    parent: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null, index: true },
    name: { type: String, required: true, trim: true, maxlength: 255 },
    slug: { type: String, required: true, unique: true, trim: true, maxlength: 255 },
    image: { type: String, default: null }, // image reference, see imageService
    metaTitle: { type: String, trim: true, maxlength: 255 },
    metaDescription: { type: String, trim: true },
    ogImage: { type: String, default: null },
    isActive: { type: Boolean, default: true },
    showOnMenu: { type: Boolean, default: false },
    sortOrder: { type: Number, default: 0 },
    legacyId: { type: Number, index: true, sparse: true },
  },
  { timestamps: true }
);

export const Category = mongoose.model('Category', categorySchema);
