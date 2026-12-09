import mongoose from 'mongoose';
import { activityLogPlugin } from './plugins/activityLog.js';

// Phone / address black- and whitelist used by the order fraud guard.
const fraudListSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['phone', 'address'], required: true },
    value: { type: String, required: true, trim: true, maxlength: 255 },
    listType: { type: String, enum: ['blacklist', 'whitelist'], required: true },
    reason: { type: String, trim: true, maxlength: 255, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    legacyId: { type: Number, index: true, sparse: true },
  },
  { timestamps: true }
);

fraudListSchema.index({ type: 1, value: 1 }, { unique: true });

fraudListSchema.plugin(activityLogPlugin, {
  logName: 'fraud_list',
  logOnly: ['type', 'value', 'listType', 'reason'],
  labelKeys: ['value'],
});

export const FraudList = mongoose.model('FraudList', fraudListSchema);
