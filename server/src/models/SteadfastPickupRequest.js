import mongoose from 'mongoose';

const { Schema } = mongoose;

const steadfastPickupRequestSchema = new Schema(
  {
    steadfastPickupId: { type: Number, required: true, unique: true },
    addressId: { type: Number, default: null },
    policeStationId: { type: Number, default: null },
    pickupLocation: { type: String, default: null },
    contactNumber: { type: String, default: null },
    note: { type: String, default: null },
    estimatedQty: { type: Number, default: null },
    serviceType: { type: String, default: null },
    reqStatus: { type: Number, default: 0 },
    alreadyPending: { type: Boolean, default: false },
    requestedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    requestedAt: { type: Date, default: Date.now },
    webhookReceivedAt: { type: Date, default: null },
    payload: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: true }
);

steadfastPickupRequestSchema.index({ requestedAt: -1 });

export const SteadfastPickupRequest = mongoose.model('SteadfastPickupRequest', steadfastPickupRequestSchema);