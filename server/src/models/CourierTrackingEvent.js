import mongoose from 'mongoose';
import { numericIdPlugin } from './plugins/numericId.js';

const { Schema } = mongoose;

/** One line of a parcel's tracking timeline (Steadfast tracking messages, Carrybee events). */
const courierTrackingEventSchema = new Schema(
  {
    order: { type: Schema.Types.ObjectId, ref: 'Order', required: true },
    courier: { type: String, required: true, trim: true, maxlength: 30 },
    message: { type: String, required: true },
    messageHash: { type: String, required: true }, // makes webhook retries idempotent
    eventAt: { type: Date, default: Date.now },
    derivedStatus: { type: String, default: null },
  },
  { timestamps: true }
);

courierTrackingEventSchema.index({ order: 1, messageHash: 1 }, { unique: true });
courierTrackingEventSchema.index({ order: 1, eventAt: -1 });
courierTrackingEventSchema.plugin(numericIdPlugin);

export const CourierTrackingEvent = mongoose.model('CourierTrackingEvent', courierTrackingEventSchema);