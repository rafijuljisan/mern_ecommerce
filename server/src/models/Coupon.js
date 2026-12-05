import mongoose from 'mongoose';
import { moneySetter } from '../utils/money.js';

const couponSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 50 },
    type: { type: String, enum: ['fixed', 'percent'], default: 'fixed' },
    value: {
      type: Number,
      required: true,
      min: 0,
      set: moneySetter,
      validate: {
        validator(v) {
          return this.type !== 'percent' || v <= 100;
        },
        message: 'A percent coupon cannot be more than 100',
      },
    },
    minSpend: { type: Number, min: 0, default: null, set: moneySetter },
    // Last valid calendar day in Dhaka, "YYYY-MM-DD" (a date, not an instant).
    expiresOn: { type: String, match: /^\d{4}-\d{2}-\d{2}$/, default: null },
    isActive: { type: Boolean, default: true },
    legacyId: { type: Number, index: true, sparse: true },
  },
  { timestamps: true }
);

export const Coupon = mongoose.model('Coupon', couponSchema);
