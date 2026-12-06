import mongoose from 'mongoose';

// Atomic counters for the integer ids the mobile app expects (Laravel auto-increment ids).
const counterSchema = new mongoose.Schema({ _id: String, seq: { type: Number, default: 0 } }, { versionKey: false });

export const Counter = mongoose.model('Counter', counterSchema);
