import mongoose from 'mongoose';
import { activityLogPlugin } from './plugins/activityLog.js';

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

// Laravel logged name/slug only; permission changes are security-relevant, so they are logged too.
roleSchema.plugin(activityLogPlugin, { logName: 'role', logOnly: ['name', 'slug', 'description', 'permissions'] });

export const Role = mongoose.model('Role', roleSchema);
