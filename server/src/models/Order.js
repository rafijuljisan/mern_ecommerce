import mongoose from 'mongoose';
import { numericIdPlugin } from './plugins/numericId.js';
import { moneySetter } from '../utils/money.js';
import { STATUS_FLOW } from '../config/orderStatus.js';
import { generateOrderNumber } from '../services/orderNumber.js';
import { nextIds } from '../utils/sequence.js';
import { activityLogPlugin } from './plugins/activityLog.js';

const { Schema } = mongoose;
const ref = (model) => ({ type: Schema.Types.ObjectId, ref: model, default: null });
const money = (extra = {}) => ({ type: Number, set: moneySetter, ...extra });

// Order lines are an immutable snapshot of what the customer bought, so they live inside the order.
const itemSchema = new Schema({
  numericId: { type: Number, index: true }, // Laravel order_items.id, used by the mobile API
  product: ref('Product'),
  variantId: { type: Schema.Types.ObjectId, default: null },
  productName: { type: String, required: true, trim: true, maxlength: 255 },
  variantName: { type: String, trim: true, maxlength: 255, default: null },
  quantity: { type: Number, required: true, min: 1 },
  unitPrice: money({ required: true, min: 0 }),
  subtotal: money({ required: true, min: 0 }),
});

const orderSchema = new Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    user: { ...ref('User'), index: true },

    customerName: { type: String, required: true, trim: true, maxlength: 255 },
    customerEmail: { type: String, trim: true, lowercase: true, maxlength: 255, default: null },
    customerPhone: { type: String, trim: true, maxlength: 255, default: null, index: true },
    shippingAddress: { type: String, trim: true, maxlength: 500, default: null },
    city: { type: String, trim: true, maxlength: 255, default: null },
    postalCode: { type: String, trim: true, maxlength: 255, default: null },
    notes: { type: String, default: null }, // customer-facing order note

    items: { type: [itemSchema], default: [] },

    subtotal: money({ default: 0, min: 0 }),
    shippingCost: money({ default: 0, min: 0 }),
    // Laravel has no discount column (total silently absorbs it); stored here for reporting.
    discount: money({ default: 0, min: 0 }),
    couponCode: { type: String, uppercase: true, trim: true, default: null },
    total: money({ default: 0, min: 0 }),

    status: { type: String, enum: STATUS_FLOW, default: 'pending', index: true },
    cancelReason: { type: String, trim: true, maxlength: 255, default: null },
    previousStatus: { type: String, default: null }, // status to restore when an on_hold order is released
    holdReason: { type: String, trim: true, maxlength: 255, default: null },
    shipAfter: { type: Date, default: null }, // when a "scheduled" order is released back to pending

    paymentStatus: { type: String, enum: ['unpaid', 'paid', 'refunded'], default: 'unpaid' },
    paymentMethod: { type: String, trim: true, default: null },

    shippingZone: ref('ShippingZone'),
    weightKg: { type: Number, default: 0 },

    // Delivery
    deliveryMethod: { type: String, maxlength: 20, default: null }, // 'direct' = our own team
    courier: { type: String, default: null },
    consignmentId: { type: String, default: null },
    courierStatus: { type: String, default: null },
    trackingNumber: { type: String, default: null },
    trackingUrl: { type: String, default: null },
    courierDeliveryFee: money({ default: null }),
    courierCodFee: money({ default: null }),
    courierCollectedAmount: money({ default: null }),
    courierPayoutStatus: { type: String, maxlength: 20, default: null },
    courierInvoiceId: { type: String, maxlength: 100, default: null },
    courierPaidAt: { type: Date, default: null },

    // Confirmation (first person to move the order into Processing)
    confirmedBy: ref('User'),
    confirmedAt: { type: Date, default: null },
    confirmedFrom: { type: String, maxlength: 30, default: null },
    callConfirmedBy: ref('User'),
    callConfirmedAt: { type: Date, default: null },
    addressVerifiedAt: { type: Date, default: null },
    warehouseNote: { type: String, maxlength: 255, default: null },

    // Fraud
    fraudStatus: { type: String, default: null },
    fraudScore: { type: Number, default: null },
    fraudData: { type: Schema.Types.Mixed, default: null },
    fraudCheckedAt: { type: Date, default: null },
    isFlagged: { type: Boolean, default: false },
    flagReasons: { type: [String], default: [] },
    steadfastCheckData: { type: Schema.Types.Mixed, default: null },
    steadfastCheckedAt: { type: Date, default: null },
    steadfastCheckError: { type: String, default: null },

    // Ad platform attribution
    fbEventId: { type: String, default: null },
    fbPurchaseSentAt: { type: Date, default: null },
    purchaseConfirmedBy: ref('User'),
    fbc: String,
    fbp: String,
    ttclid: String,
    ttp: String,
    landingUrl: String,
    fbclid: String,
    gclid: String,

    // Where the order came from
    salesChannel: { type: String, enum: ['online_store', 'facebook_shop', 'manual'], default: 'online_store' },
    trafficSource: { type: String, maxlength: 40, default: null, index: true },
    utmSource: String,
    utmMedium: String,
    utmCampaign: String,
    utmTerm: String,
    utmContent: String,
    utmId: String,
    referrerHost: String,
    lastTouchSource: String,
    lastTouch: { type: Schema.Types.Mixed, default: null },

    ipAddress: { type: String, maxlength: 45, default: null },
    userAgent: { type: String, maxlength: 255, default: null },

    legacyId: { type: Number, index: true, sparse: true },
  },
  { timestamps: true }
);

orderSchema.index({ createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ confirmedBy: 1, confirmedAt: -1 });
orderSchema.index({ courier: 1, consignmentId: 1 });
orderSchema.index({ isFlagged: 1 });

orderSchema.pre('validate', async function assignOrderNumber(next) {
  try {
    if (this.isNew && !this.orderNumber) this.orderNumber = await generateOrderNumber();

    const missing = this.items.filter((i) => i.numericId == null);
    if (missing.length) {
      const first = await nextIds('OrderItem', missing.length);
      missing.forEach((item, index) => {
        item.numericId = first + index;
      });
    }
    next();
  } catch (err) {
    next(err);
  }
});

// Port of OrderTrackingObserver: remember whether this save changes the status, then fire the
// Shipped / Delivered / Returning / Returned events afterwards (loaded lazily to avoid an import cycle).
orderSchema.pre('save', function rememberStatusChange(next) {
  this.$locals.statusChanged = !this.isNew && this.isModified('status');
  next();
});

orderSchema.post('save', (doc) => {
  if (!doc.$locals.statusChanged) return;
  doc.$locals.statusChanged = false;

  import('../services/orderLifecycle.js')
    .then(({ onOrderStatusChanged }) => onOrderStatusChanged(doc._id, doc.status))
    .catch((err) => console.warn('Order lifecycle hook skipped:', err.message));
});

orderSchema.plugin(activityLogPlugin, {
  logName: 'order',
  logOnly: [
    'orderNumber',
    'customerName',
    'customerPhone',
    'status',
    'paymentStatus',
    'paymentMethod',
    'total',
    'trackingNumber',
    'courier',
    'courierStatus',
    'consignmentId',
    'fraudStatus',
    'isFlagged',
    'holdReason',
    'deliveryMethod',
    'cancelReason',
    'trafficSource',
  ],
});

orderSchema.plugin(numericIdPlugin);

export const Order = mongoose.model('Order', orderSchema);
