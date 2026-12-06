import mongoose from 'mongoose';
import { numericIdPlugin } from './plugins/numericId.js';
import { moneySetter } from '../utils/money.js';

const { Schema } = mongoose;
const money = () => ({ type: Number, min: 0, set: moneySetter, default: null });

// One row per phone number: a checkout that was started but not finished (a "lead" staff can call).
const incompleteOrderSchema = new Schema(
  {
    phone: { type: String, required: true, unique: true }, // normalised 01XXXXXXXXX
    name: { type: String, trim: true, maxlength: 255, default: 'Unknown' },
    email: { type: String, trim: true, maxlength: 255, default: null },
    shippingAddress: { type: String, trim: true, default: null },
    city: { type: String, trim: true, maxlength: 255, default: null },
    postalCode: { type: String, trim: true, maxlength: 255, default: null },
    shippingZone: { type: Schema.Types.ObjectId, ref: 'ShippingZone', default: null },

    // [{ productId, variantId, name, variant, price, quantity, isFreeShipping }]
    cartSnapshot: { type: [Schema.Types.Mixed], default: [] },
    subtotal: money(),
    shippingCost: money(),
    total: money(),

    source: { type: String, default: 'checkout' }, // checkout | quick_checkout | landing
    landingSlug: { type: String, default: null },
    status: { type: String, enum: ['pending', 'recovered', 'abandoned'], default: 'pending', index: true },
    attempts: { type: Number, default: 1 },
    failedReason: { type: String, default: null },

    ipAddress: { type: String, maxlength: 45, default: null },
    userAgent: { type: String, maxlength: 255, default: null },
    fbc: { type: String, default: null },
    fbp: { type: String, default: null },
    ttclid: { type: String, default: null },
    ttp: { type: String, default: null },
    landingUrl: { type: String, maxlength: 500, default: null },
    lastActivityAt: { type: Date, default: Date.now, index: true },

    callStatus: { type: String, default: 'not_called' },
    callStatusUpdatedAt: { type: Date, default: null },
    callStatusUpdatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },

    trafficSource: { type: String, default: null },
    utmSource: String,
    utmMedium: String,
    utmCampaign: String,
    utmTerm: String,
    utmContent: String,
    utmId: String,
    fbclid: String,
    gclid: String,
    referrerHost: String,
    lastTouchSource: String,
    lastTouch: { type: Schema.Types.Mixed, default: null },

    legacyId: { type: Number, index: true, sparse: true },
  },
  { timestamps: true }
);

incompleteOrderSchema.plugin(numericIdPlugin);

export const IncompleteOrder = mongoose.model('IncompleteOrder', incompleteOrderSchema);
