import mongoose from 'mongoose';

const settingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, trim: true, lowercase: true, maxlength: 100 },
    value: { type: mongoose.Schema.Types.Mixed, default: null },
    isPublic: { type: Boolean, default: false }, // exposed on GET /api/settings/public
  },
  { timestamps: true }
);

export const Setting = mongoose.model('Setting', settingSchema);
