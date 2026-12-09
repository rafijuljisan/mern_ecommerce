import mongoose from 'mongoose';

const { Schema } = mongoose;

/** FCM registration token of one phone / browser (Laravel's device_tokens table). */
const deviceTokenSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    token: { type: String, required: true, unique: true, maxlength: 255 },
    platform: { type: String, enum: ['android', 'ios', 'web'], default: 'android' },
    lastUsedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const DeviceToken = mongoose.model('DeviceToken', deviceTokenSchema);