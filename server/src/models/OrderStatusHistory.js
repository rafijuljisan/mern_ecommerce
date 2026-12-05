import mongoose from 'mongoose';

const orderStatusHistorySchema = new mongoose.Schema({
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
  status: { type: String, required: true },
  note: { type: String, maxlength: 255, default: null },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }, // who changed it (null = system/customer)
  createdAt: { type: Date, default: Date.now },
});

export const OrderStatusHistory = mongoose.model('OrderStatusHistory', orderStatusHistorySchema);