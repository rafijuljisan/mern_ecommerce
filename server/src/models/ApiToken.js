import mongoose from 'mongoose';

// Long-lived device tokens for the mobile app (Laravel Sanctum "personal access tokens").
const apiTokenSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, maxlength: 255 }, // device name: one token per device
    tokenHash: { type: String, required: true }, // sha256 of the secret part
    lastUsedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const ApiToken = mongoose.model('ApiToken', apiTokenSchema);
