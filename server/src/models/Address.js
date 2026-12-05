import mongoose from 'mongoose';

const addressSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    label: { type: String, enum: ['Home', 'Work', 'Other'], default: 'Home' },
    recipientName: { type: String, required: true, trim: true, maxlength: 255 },
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    address: { type: String, required: true, trim: true, maxlength: 500 },
    city: { type: String, required: true, trim: true, maxlength: 100 },
    postalCode: { type: String, trim: true, maxlength: 20, default: null },
    isDefault: { type: Boolean, default: false },
    legacyId: { type: Number, index: true, sparse: true },
  },
  { timestamps: true }
);

export const Address = mongoose.model('Address', addressSchema);