import mongoose from 'mongoose';

const roleSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, trim: true, maxlength: 255 },
    permissions: { type: [String], default: [] },
    legacyId: { type: Number, index: true, sparse: true }, // roles.id from the Laravel DB
  },
  { timestamps: true }
);

export const Role = mongoose.model('Role', roleSchema);
