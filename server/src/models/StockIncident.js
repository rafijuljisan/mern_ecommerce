import mongoose from 'mongoose';
import { CLAIM_STATUSES, INCIDENT_STATUSES, INCIDENT_TYPE_KEYS } from '../config/incidentTypes.js';
import { moneySetter } from '../utils/money.js';
import { activityLogPlugin } from './plugins/activityLog.js';
import { numericIdPlugin } from './plugins/numericId.js';

const { Schema } = mongoose;
const ref = (model) => ({ type: Schema.Types.ObjectId, ref: model, default: null });
const money = (extra = {}) => ({ type: Number, min: 0, set: moneySetter, ...extra });

/** Compensation received from a courier. `token` makes a double click harmless. */
const claimPaymentSchema = new Schema(
  {
    token: { type: String, required: true },
    amount: money({ required: true }),
    paidOn: { type: Date, required: true },
    reference: { type: String, trim: true, maxlength: 100, default: null },
    recordedBy: ref('User'),
    recordedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

/**
 * One lost / damaged / sample line. Immutable history: a mistake is reversed, never edited or deleted.
 * A report of several order lines shares one batchToken, and is reversed as a whole.
 */
const stockIncidentSchema = new Schema(
  {
    number: { type: String, required: true, unique: true }, // INC-YYMM000123
    batchToken: { type: String, required: true, index: true },
    lineKey: { type: String, required: true }, // which line of the batch: order item id, or product[:variant]
    type: { type: String, enum: INCIDENT_TYPE_KEYS, required: true, index: true },
    incidentDate: { type: Date, required: true }, // start of the day in Dhaka

    product: ref('Product'),
    variantId: { type: Schema.Types.ObjectId, default: null },
    productName: { type: String, required: true, trim: true, maxlength: 255 },
    variantName: { type: String, trim: true, maxlength: 255, default: null },
    quantity: { type: Number, required: true, min: 1 },
    stockAdjusted: { type: Boolean, default: false }, // true = the units were taken off stock (a reversal puts them back)

    order: ref('Order'),
    orderItemId: { type: Schema.Types.ObjectId, default: null },
    orderNumber: { type: String, trim: true, default: null },
    courier: { type: String, trim: true, default: null }, // null for direct delivery

    recipientName: { type: String, trim: true, maxlength: 150, default: null }, // samples
    reason: { type: String, trim: true, maxlength: 255, default: null },
    note: { type: String, trim: true, maxlength: 1000, default: null },

    status: { type: String, enum: INCIDENT_STATUSES, default: 'posted', index: true },

    claimStatus: { type: String, enum: CLAIM_STATUSES, default: 'none', index: true },
    claimAmount: money({ default: 0 }),
    claimReceived: money({ default: 0 }),
    claimPayments: { type: [claimPaymentSchema], default: [] },

    createdBy: ref('User'),
    reversedBy: ref('User'),
    reversedAt: { type: Date, default: null },
    reverseReason: { type: String, trim: true, maxlength: 400, default: null },
  },
  { timestamps: true }
);

// A repeated request (double click, retry) can never create the same line twice.
stockIncidentSchema.index({ batchToken: 1, lineKey: 1 }, { unique: true });
stockIncidentSchema.index({ order: 1, status: 1 });
stockIncidentSchema.index({ incidentDate: -1, _id: -1 });

stockIncidentSchema.plugin(activityLogPlugin, {
  logName: 'stock_incident',
  logOnly: [
    'number',
    'type',
    'status',
    'productName',
    'quantity',
    'orderNumber',
    'reason',
    'claimStatus',
    'claimAmount',
    'claimReceived',
    'reverseReason',
  ],
  labelKeys: ['number'],
});

stockIncidentSchema.plugin(numericIdPlugin);

export const StockIncident = mongoose.model('StockIncident', stockIncidentSchema);