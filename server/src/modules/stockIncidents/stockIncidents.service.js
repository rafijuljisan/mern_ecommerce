import mongoose from 'mongoose';
import { INCIDENT_TYPES } from '../../config/incidentTypes.js';
import { statusLabel } from '../../config/orderStatus.js';
import { Order } from '../../models/Order.js';
import { Product } from '../../models/Product.js';
import { StockIncident } from '../../models/StockIncident.js';
import { ApiError } from '../../utils/ApiError.js';
import { dhakaBounds } from '../../utils/dhaka.js';
import { escapeRegex } from '../../utils/escapeRegex.js';
import { buildMeta } from '../../utils/pagination.js';
import { presentIncident } from './stockIncidents.presenter.js';
import { assertReportable, pendingLines } from './stockIncidents.orders.js';

const OBJECT_ID_RE = /^[0-9a-fA-F]{24}$/;
const PRODUCT_SEARCH_LIMIT = 15;

function buildFilter(q) {
  const filter = {};

  if (q.search) {
    const rx = new RegExp(escapeRegex(q.search), 'i');
    filter.$or = [{ number: rx }, { orderNumber: rx }, { productName: rx }, { recipientName: rx }];
  }
  if (q.type) filter.type = q.type;
  if (q.status) filter.status = q.status;
  if (q.claim) filter.claimStatus = q.claim;

  const bounds = dhakaBounds(q.from, q.to);
  if (bounds.from || bounds.to) {
    filter.incidentDate = {
      ...(bounds.from ? { $gte: bounds.from } : {}),
      ...(bounds.to ? { $lte: bounds.to } : {}),
    };
  }

  return filter;
}

/** The incident types for the form and filter dropdowns (single source of truth: config/incidentTypes.js). */
export const options = () => ({
  types: Object.entries(INCIDENT_TYPES).map(([key, definition]) => ({ key, ...definition })),
});

export async function list(q) {
  const filter = buildFilter(q);

  const [rows, total, statsRows] = await Promise.all([
    StockIncident.find(filter)
      .sort({ incidentDate: -1, _id: -1 })
      .skip((q.page - 1) * q.limit)
      .limit(q.limit)
      .lean(),
    StockIncident.countDocuments(filter),
    // The cards follow the current filters and count posted incidents only (reversed ones are history).
    StockIncident.aggregate([
      { $match: { ...filter, status: 'posted' } },
      {
        $group: {
          _id: null,
          lostUnits: { $sum: { $cond: [{ $ne: ['$type', 'sample'] }, '$quantity', 0] } },
          sampleUnits: { $sum: { $cond: [{ $eq: ['$type', 'sample'] }, '$quantity', 0] } },
          claimsOutstanding: {
            $sum: {
              $cond: [{ $in: ['$claimStatus', ['filed', 'partial']] }, { $subtract: ['$claimAmount', '$claimReceived'] }, 0],
            },
          },
        },
      },
    ]),
  ]);

  const stats = statsRows[0] ?? {};

  return {
    items: rows.map(presentIncident),
    meta: {
      ...buildMeta(q.page, q.limit, total),
      stats: {
        lostUnits: stats.lostUnits ?? 0,
        sampleUnits: stats.sampleUnits ?? 0,
        claimsOutstanding: Math.max(0, stats.claimsOutstanding ?? 0),
      },
    },
  };
}

/**
 * Finds an order by order number, consignment id, tracking number or its id, and returns the lines that can
 * still be reported. Throws (with a message the form can show) when it cannot be reported.
 */
export async function lookupOrder(term) {
  const value = String(term ?? '').trim();
  if (!value) throw new ApiError(422, 'Enter an order number, consignment ID or tracking number.');

  const filters = [{ orderNumber: value }, { consignmentId: value }, { trackingNumber: value }];
  if (OBJECT_ID_RE.test(value)) filters.push({ _id: value });

  const order = await Order.findOne({ $or: filters });
  if (!order) throw ApiError.notFound(`No order matches "${value}".`);

  assertReportable(order);

  const lines = (await pendingLines(order)).filter((line) => line.pending > 0);
  if (lines.length === 0) throw new ApiError(422, `Order ${order.orderNumber} has no units left to report.`);

  return {
    order: {
      id: String(order._id),
      orderNumber: order.orderNumber,
      status: order.status,
      statusLabel: statusLabel(order.status),
      courier: order.courier ?? null,
      customerName: order.customerName,
    },
    lines: lines.map(({ itemId, name, ordered, reported, pending }) => ({ itemId, name, ordered, reported, pending })),
  };
}

/** Product search for the "lost by us / sample" form, with the stock on hand of each product / variant. */
export async function searchProducts(term) {
  const value = String(term ?? '').trim().slice(0, 100);
  const filter = {};

  if (value) {
    const rx = new RegExp(escapeRegex(value), 'i');
    filter.$or = [{ name: rx }, { 'variants.sku': rx }];
  }

  const products = await Product.find(filter)
    .select('name trackStock stockQuantity variants')
    .sort({ name: 1 })
    .limit(PRODUCT_SEARCH_LIMIT)
    .lean();

  return products.map((product) => ({
    id: String(product._id),
    name: product.name,
    trackStock: Boolean(product.trackStock),
    stockQuantity: Number(product.stockQuantity ?? 0),
    variants: (product.variants ?? []).map((variant) => ({
      id: String(variant._id),
      name: variant.title || `${variant.attributeName}: ${variant.attributeValue}`,
      sku: variant.sku,
      trackStock: Boolean(variant.trackStock),
      stockQuantity: Number(variant.stockQuantity ?? 0),
    })),
  }));
}

export const isObjectId = (value) => mongoose.isValidObjectId(value) && OBJECT_ID_RE.test(String(value));