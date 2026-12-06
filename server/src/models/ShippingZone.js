import mongoose from 'mongoose';
import { numericIdPlugin } from './plugins/numericId.js';
import { moneySetter } from '../utils/money.js';

export const COURIERS = ['steadfast', 'pathao', 'redx', 'carrybee'];

const shippingZoneSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 255 },
    slug: { type: String, required: true, unique: true, trim: true, maxlength: 255 },
    baseCharge: { type: Number, default: 0, min: 0, set: moneySetter },
    perKgCharge: { type: Number, default: 0, min: 0, set: moneySetter },
    defaultCourier: { type: String, enum: [...COURIERS, null], default: null },
    freeAbove: { type: Number, min: 0, default: null, set: moneySetter },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
    legacyId: { type: Number, index: true, sparse: true },
  },
  { timestamps: true }
);

shippingZoneSchema.plugin(numericIdPlugin);

export const ShippingZone = mongoose.model('ShippingZone', shippingZoneSchema);
