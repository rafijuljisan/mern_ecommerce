import mongoose from 'mongoose';

const bannerSchema = new mongoose.Schema(
  {
    title: { type: String, trim: true, maxlength: 255, default: null },
    linkUrl: { type: String, trim: true, maxlength: 255, default: null },
    image: { type: String, required: true }, // desktop image reference
    mobileImage: { type: String, default: null },
    bannerType: { type: String, trim: true, default: 'slider', index: true },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    legacyId: { type: Number, index: true, sparse: true },
  },
  { timestamps: true }
);

export const Banner = mongoose.model('Banner', bannerSchema);
