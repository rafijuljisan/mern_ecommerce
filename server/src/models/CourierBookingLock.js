import mongoose from 'mongoose';

const { Schema } = mongoose;

/**
 * Stands in for Laravel's row lock during courier booking: the order id is the _id, so a second
 * booking for the same order fails with a duplicate-key error. The TTL index frees a lock that a
 * crashed process left behind.
 */
const courierBookingLockSchema = new Schema(
  { _id: Schema.Types.ObjectId, createdAt: { type: Date, default: Date.now, expires: 120 } },
  { versionKey: false }
);

export const CourierBookingLock = mongoose.model('CourierBookingLock', courierBookingLockSchema);