import mongoose from 'mongoose';
import { numericIdPlugin } from './plugins/numericId.js';

// Internal staff notes on an order (not visible to the customer).
const orderNoteSchema = new mongoose.Schema({
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  body: { type: String, required: true, trim: true },
  createdAt: { type: Date, default: Date.now },
});

orderNoteSchema.plugin(numericIdPlugin);

export const OrderNote = mongoose.model('OrderNote', orderNoteSchema);
