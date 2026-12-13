import mongoose from 'mongoose';

const bannerSchema = new mongoose.Schema(
  {
    title: { type: String, trim: true, maxlength: 255, default: null },
    linkUrl: { type: String, trim: true, maxlength: 255, default: null },
    image: { type: String, required: true }, // desktop image reference
    mobileImage: { type: String, default: null },

    // Per-slide hero content (all optional; the storefront falls back to the global hero text).
    eyebrow: { type: String, trim: true, maxlength: 60, default: null },
    heading: { type: String, trim: true, maxlength: 120, default: null },
    text: { type: String, trim: true, maxlength: 300, default: null },
    ctaLabel: { type: String, trim: true, maxlength: 30, default: null },
    ctaUrl: { type: String, trim: true, maxlength: 255, default: null },
    cta2Label: { type: String, trim: true, maxlength: 30, default: null },
    cta2Url: { type: String, trim: true, maxlength: 255, default: null },

    // Admin colour override for the slide background gradient (hex). Empty = use the auto colours.
    colorA: { type: String, trim: true, maxlength: 7, default: null },
    colorB: { type: String, trim: true, maxlength: 7, default: null },

    // Computed on the server from the image whenever it changes. Never set by clients.
    autoColorA: { type: String, default: null },
    autoColorB: { type: String, default: null },
    bannerType: { type: String, trim: true, default: 'slider', index: true },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    legacyId: { type: Number, index: true, sparse: true },
  },
  { timestamps: true }
);

export const Banner = mongoose.model('Banner', bannerSchema);
