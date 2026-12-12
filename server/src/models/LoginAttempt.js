import mongoose from 'mongoose';

const { Schema } = mongoose;

/** Attempts older than this are deleted automatically (Laravel kept them forever). */
export const LOGIN_ATTEMPT_RETENTION_DAYS = 180;

const loginAttemptSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 255 },
    ipAddress: { type: String, default: null, maxlength: 64 },
    userAgent: { type: String, default: null, maxlength: 500 },
    status: { type: String, enum: ['success', 'failed', 'locked'], required: true },
    /** e.g. invalid_credentials, account_locked, no_admin_access, google_login */
    reason: { type: String, default: null, maxlength: 100 },
    channel: { type: String, enum: ['web', 'mobile'], default: 'web' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// TTL index: also serves "newest first" sorting.
loginAttemptSchema.index({ createdAt: 1 }, { expireAfterSeconds: LOGIN_ATTEMPT_RETENTION_DAYS * 24 * 60 * 60 });
loginAttemptSchema.index({ email: 1, createdAt: -1 });
loginAttemptSchema.index({ ipAddress: 1, createdAt: -1 });
loginAttemptSchema.index({ status: 1, createdAt: -1 });

export const LoginAttempt = mongoose.models.LoginAttempt || mongoose.model('LoginAttempt', loginAttemptSchema);