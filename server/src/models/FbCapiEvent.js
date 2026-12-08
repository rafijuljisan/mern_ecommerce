import mongoose from 'mongoose';

const { Schema } = mongoose;

/** Durable record of every server-side Meta / TikTok event (port of Laravel's fb_capi_events). */
const fbCapiEventSchema = new Schema(
  {
    platform: { type: String, enum: ['facebook', 'tiktok'], default: 'facebook', index: true },
    eventName: { type: String, required: true, trim: true, maxlength: 100 },
    eventId: { type: String, required: true, index: true },
    order: { type: Schema.Types.ObjectId, ref: 'Order', default: null, index: true },
    pixelId: { type: String, default: null },
    workerUrl: { type: String, required: true },
    requestPayload: { type: Schema.Types.Mixed, default: null },
    responsePayload: { type: Schema.Types.Mixed, default: null },
    httpStatus: { type: Number, default: null },
    status: { type: String, enum: ['pending', 'sent', 'failed'], default: 'pending', index: true },
    attempts: { type: Number, default: 0 },
    errorMessage: { type: String, default: null },
  },
  { timestamps: true }
);

fbCapiEventSchema.index({ createdAt: -1 });

export const FbCapiEvent = mongoose.model('FbCapiEvent', fbCapiEventSchema);