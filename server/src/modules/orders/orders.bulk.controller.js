import { Order } from '../../models/Order.js';
import { ensureNumericId } from '../../models/plugins/numericId.js';
import { renderInvoicePdf } from '../../services/invoicePdf.js';
import { renderLabelsPdf } from '../../services/labelPdf.js';
import { lastKnownPoliceStations, policeStations } from '../../services/steadfastCourier.js';
import { ApiError } from '../../utils/ApiError.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { csvRow } from '../../utils/csv.js';
import { buildOrderFilter } from './orders.filters.js';
import { HEAVY_LIST_FIELDS } from './orders.service.js';
import * as bulk from './orders.bulk.service.js';

/* --------------------------------- bulk actions --------------------------------- */

const bulkAction = (action, verb) =>
  asyncHandler(async (req, res) => {
    const { done, skipped } = await action(req.body, req.user);

    res.json({
      success: true,
      message: `${done} order(s) ${verb}${skipped.length ? `, ${skipped.length} skipped` : ''}.`,
      data: { done, skipped },
    });
  });

export const bulkStatus = bulkAction(bulk.bulkStatus, 'updated');
export const bulkMarkPaid = bulkAction(bulk.bulkMarkPaid, 'marked paid');
export const bulkSyncCourier = bulkAction(bulk.bulkSyncCourier, 'synced');
export const bulkDispatch = bulkAction(bulk.bulkDispatch, 'booked with Steadfast');

const toList = (grouped) => Object.entries(grouped).map(([name, thanas]) => ({ name, thanas }));

/** Steadfast districts and thanas for the dispatch dialog (live list, last known list as fallback). */
export const steadfastLocations = asyncHandler(async (_req, res) => {
  try {
    res.json({ success: true, data: { usingFallback: false, districts: toList(await policeStations()) } });
  } catch (err) {
    const last = lastKnownPoliceStations();
    if (!last) throw new ApiError(502, `Could not load Steadfast locations: ${err.message}`);

    res.json({ success: true, data: { usingFallback: true, districts: toList(last) } });
  }
});

/* ----------------------------------- documents ----------------------------------- */

function sendPdf(res, { buffer, filename }, disposition) {
  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `${disposition}; filename="${filename}"`,
    'Content-Length': String(buffer.length),
  });
  res.send(buffer);
}

export const invoice = asyncHandler(async (req, res) => {
  sendPdf(res, await renderInvoicePdf(req.params.id), 'attachment');
});

/** The label renderer works with integer ids, so the web ids are translated here (order kept). */
export const labels = asyncHandler(async (req, res) => {
  const docs = await Order.find({ _id: { $in: req.body.ids } }).select('numericId');
  const numeric = new Map();
  for (const doc of docs) numeric.set(String(doc._id), await ensureNumericId(doc)); // eslint-disable-line no-await-in-loop

  const ids = req.body.ids.map((id) => numeric.get(String(id))).filter((id) => id != null);
  const result = ids.length ? await renderLabelsPdf(ids, req.body.size) : null;
  if (!result) throw ApiError.notFound('No matching orders found.');

  sendPdf(res, result, 'inline');
});

/* -------------------------------------- CSV -------------------------------------- */

const EXPORT_LIMIT = 20000;

const HEADERS = [
  'Invoice No', 'Order Time', 'Customer Name', 'Phone', 'Email', 'Address', 'City', 'Zone',
  'Products', 'Items', 'Method', 'Amount', 'Status', 'Payment Status',
  'Courier', 'Courier Status', 'Consignment ID', 'Tracking No',
  'Source', 'Campaign', 'Confirmed By', 'Confirmed At',
];

/** "2026-12-09 14:05:00" in Dhaka time (Bangladesh has no daylight saving). */
const dhakaStamp = (date) => (date ? new Date(new Date(date).getTime() + 6 * 3600_000).toISOString().slice(0, 19).replace('T', ' ') : '');

const rowOf = (order) => [
  order.orderNumber,
  dhakaStamp(order.createdAt),
  order.customerName,
  order.customerPhone,
  order.customerEmail,
  order.shippingAddress,
  order.city,
  order.shippingZone?.name,
  (order.items ?? []).map((i) => `${i.productName}${i.variantName ? ` (${i.variantName})` : ''} x${i.quantity}`).join(' | '),
  (order.items ?? []).reduce((sum, i) => sum + Number(i.quantity), 0),
  order.paymentMethod,
  Number(order.total).toFixed(2),
  order.status,
  order.paymentStatus,
  order.courier || (order.deliveryMethod === 'direct' ? 'direct' : ''),
  order.courierStatus,
  order.consignmentId,
  order.trackingNumber,
  order.trafficSource,
  order.utmCampaign,
  order.confirmedBy?.name ?? (order.confirmedAt ? 'Unknown' : ''),
  dhakaStamp(order.confirmedAt),
];

export const exportCsv = asyncHandler(async (req, res) => {
  const q = req.query;
  const filter = buildOrderFilter(q);

  res.set({
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="orders-${dhakaStamp(new Date()).replace(/[: ]/g, '-')}.csv"`,
  });

  try {
    res.write('\uFEFF'); // BOM so Excel shows Bangla text correctly
    res.write(csvRow(HEADERS));

    const cursor = Order.find(filter)
      .sort({ [q.sort]: q.order === 'asc' ? 1 : -1, _id: -1 })
      .limit(EXPORT_LIMIT)
      .select(HEAVY_LIST_FIELDS)
      .populate('confirmedBy', 'name')
      .populate('shippingZone', 'name')
      .lean()
      .cursor();

    for await (const order of cursor) res.write(csvRow(rowOf(order)));
    res.end();
  } catch (err) {
    // Headers are already sent: the normal error handler cannot answer any more.
    if (!res.headersSent) throw err;
    console.error('Orders CSV export failed midway:', err);
    res.end();
  }
});