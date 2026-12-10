import mongoose from 'mongoose';

/**
 * One-time links for setting a password: staff invitations and admin-issued resets.
 * Only a SHA-256 hash of the token is stored; the raw token exists only inside the link.
 */
const passwordTokenSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    purpose: { type: String, enum: ['invite', 'reset'], required: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

// MongoDB deletes expired links on its own (TTL index).
passwordTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const PasswordToken = mongoose.model('PasswordToken', passwordTokenSchema);