import mongoose from 'mongoose';
import { INCIDENT_TYPES } from '../../config/incidentTypes.js';
import { Order } from '../../models/Order.js';
import { OrderStatusHistory } from '../../models/OrderStatusHistory.js';
import { Product } from '../../models/Product.js';
import { StockIncident } from '../../models/StockIncident.js';
import { ApiError } from '../../utils/ApiError.js';
import { nextIds } from '../../utils/sequence.js';
import { limitText } from '../../utils/text.js';
import { applyStatus } from '../orders/orders.actions.service.js';
import { parseDay, todayYmd } from './stockIncidents.dates.js';
import { assertReportable, lineName, pendingLines } from './stockIncidents.orders.js';

function definition(type, kind) {
  const def = INCIDENT_TYPES[type];
  if (!def || def.kind !== kind) throw new ApiError(422, 'Choose a valid incident type.');
  return def;
}

/** INC-2612000123: year + month, then the sequence number. */
function numberFor(id) {
  const [year, month] = todayYmd().split('-');
  return `INC-${year.slice(2)}${month}${String(id).padStart(6, '0')}`;
}

/** Creates one incident row. `id` comes from the sequence, so number and numericId never collide. */
async function createRow(data, id, session) {
  const row = new StockIncident({ ...data, numericId: id, number: numberFor(id), status: 'posted', claimStatus: 'none' });
  await row.save({ session });
  return row;
}

/**
 * Runs one report as a single transaction. The same token twice (double click, retry) returns the rows the
 * first request created instead of recording the incident again.
 */
async function runBatch(token, work) {
  const existing = await StockIncident.find({ batchToken: token }).sort({ numericId: 1 });
  if (existing.length > 0) return { incidents: existing, duplicate: true };

  let incidents = [];

  try {
    await mongoose.connection.transaction(async (session) => {
      incidents = await work(session);
    });
  } catch (err) {
    if (err instanceof ApiError) throw err;

    // Two identical requests arrived at once and the other one won.
    if (err?.code === 11000) {
      const raced = await StockIncident.find({ batchToken: token }).sort({ numericId: 1 });
      if (raced.length > 0) return { incidents: raced, duplicate: true };
    }

    console.error('Stock incident failed', err);
    throw new ApiError(422, `Could not record the incident: ${err.message}`);
  }

  return { incidents, duplicate: false };
}

/* ------------------------------ order incidents (courier lost / damaged) ------------------------------ */

export async function recordOrderIncident(input, user) {
  const def = definition(input.type, 'order');
  const date = parseDay(input.incidentDate, 'The date');
  const reason = input.reason.trim();
  const note = input.note.trim() || null;

  if (!input.orderId) throw new ApiError(422, 'Find the order first.');
  if (!reason) throw new ApiError(422, 'Enter a reason (for example: "Steadfast confirmed the parcel is lost").');

  const wanted = new Map();
  for (const line of input.lines ?? []) {
    if (line.quantity > 0) wanted.set(line.itemId, (wanted.get(line.itemId) ?? 0) + line.quantity);
  }
  if (wanted.size === 0) throw new ApiError(422, 'Enter how many units were lost or damaged.');

  return runBatch(input.token, async (session) => {
    const order = await Order.findById(input.orderId).session(session);
    if (!order) throw ApiError.notFound('Order not found.');
    assertReportable(order);

    const lines = new Map((await pendingLines(order, session)).map((line) => [line.itemId, line]));
    const firstId = await nextIds('StockIncident', wanted.size);

    const rows = [];
    const summary = [];
    let offset = 0;

    for (const [itemId, quantity] of wanted) {
      const line = lines.get(itemId);
      if (!line) throw new ApiError(422, 'An item in this report is not part of the order.');
      if (quantity > line.pending) {
        throw new ApiError(422, `Only ${line.pending} unit(s) of "${line.name}" are still unaccounted for.`);
      }

      // eslint-disable-next-line no-await-in-loop
      const row = await createRow(
        {
          type: input.type,
          batchToken: input.token,
          lineKey: itemId,
          incidentDate: date,
          product: line.item.product ?? null,
          variantId: line.item.variantId ?? null,
          productName: line.item.productName,
          variantName: line.item.variantName ?? null,
          quantity,
          stockAdjusted: false, // the units already left the warehouse
          order: order._id,
          orderItemId: line.item._id,
          orderNumber: order.orderNumber,
          courier: order.courier ?? null,
          reason,
          note,
          createdBy: user._id,
        },
        firstId + offset,
        session
      );

      offset += 1;
      rows.push(row);
      summary.push(`${quantity} × ${line.name}`);
    }

    const timeline = limitText(`${def.label}: ${summary.join(', ')} — ${reason} (${rows[0].number})`, 250, '…');
    const everyUnitGone = (await pendingLines(order, session)).every((line) => line.pending === 0);

    if (everyUnitGone && order.status !== 'lost') {
      await applyStatus(order, 'lost', timeline, user, session);
    } else {
      await OrderStatusHistory.create([{ order: order._id, status: order.status, note: timeline, user: user._id }], { session });
    }

    return rows;
  });
}

/* ------------------------------ stock incidents (lost by us, samples) ------------------------------ */

export async function recordStockIncident(input, user) {
  definition(input.type, 'stock');
  const date = parseDay(input.incidentDate, 'The date');
  const recipient = input.recipientName.trim();
  const note = input.note.trim() || null;
  let reason = input.reason.trim();

  if (!input.productId) throw new ApiError(422, 'Select a product.');
  if (!input.quantity) throw new ApiError(422, 'The quantity must be at least 1.');

  if (input.type === 'sample') {
    if (!recipient) throw new ApiError(422, 'Enter who received the sample.');
    reason = reason || 'Free sample';
  } else if (!reason) {
    throw new ApiError(422, 'Enter a reason.');
  }

  return runBatch(input.token, async (session) => {
    const product = await Product.findById(input.productId).session(session);
    if (!product) throw new ApiError(422, 'The product no longer exists.');

    let variant = null;
    if (product.variants.length > 0) {
      variant = input.variantId ? product.variants.id(input.variantId) : null;
      if (!variant) throw new ApiError(422, `Choose a variant of "${product.name}".`);
    }

    const target = variant ?? product;
    const variantName = variant ? variant.title || `${variant.attributeName}: ${variant.attributeValue}` : null;
    const label = lineName({ productName: product.name, variantName });

    // Products that do not track stock still keep the incident on record, but there is no stock to change.
    let stockAdjusted = false;
    if (target.trackStock) {
      const onHand = Number(target.stockQuantity ?? 0);
      if (onHand < input.quantity) {
        throw new ApiError(422, `Only ${onHand} of "${label}" on hand, but ${input.quantity} needed. Fix the stock count first.`);
      }

      target.stockQuantity = onHand - input.quantity;
      await product.save({ session }); // the product total is re-derived by Product's save hook
      stockAdjusted = true;
    }

    const [firstId] = [await nextIds('StockIncident', 1)];
    const row = await createRow(
      {
        type: input.type,
        batchToken: input.token,
        lineKey: `${product._id}:${variant?._id ?? ''}`,
        incidentDate: date,
        product: product._id,
        variantId: variant?._id ?? null,
        productName: product.name,
        variantName,
        quantity: input.quantity,
        stockAdjusted,
        recipientName: recipient || null,
        reason,
        note,
        createdBy: user._id,
      },
      firstId,
      session
    );

    return [row];
  });
}

/* ------------------------------------------- reverse ------------------------------------------- */

/** Puts the units of a reversed incident back on the shelf. A product or variant deleted since then is skipped. */
async function restoreStock(row, session) {
  const product = await Product.findById(row.product).session(session);
  if (!product) return;

  const variant = row.variantId ? product.variants.id(row.variantId) : null;
  if (row.variantId && !variant) return;

  const target = variant ?? product;
  target.stockQuantity = Number(target.stockQuantity ?? 0) + row.quantity;
  await product.save({ session });
}

/**
 * Order is "Lost / Damaged" because every unit was written off. After a reversal, move it back to where it was,
 * unless other posted incidents still cover every unit.
 */
async function restoreOrder(orderId, number, reason, user, session) {
  const order = await Order.findById(orderId).session(session);
  if (!order || order.status !== 'lost') return;

  const stillAllWrittenOff = (await pendingLines(order, session)).every((line) => line.pending === 0);
  if (stillAllWrittenOff) return;

  const previous = await OrderStatusHistory.findOne({ order: order._id, status: { $ne: 'lost' } })
    .sort({ _id: -1 })
    .session(session);

  await applyStatus(order, previous?.status || 'processing', `Incident ${number} reversed: ${reason}`, user, session);
}

/** "Found later" or "entered by mistake": reverses every line of the batch the incident belongs to. */
export async function reverseIncident(id, reason, user) {
  const cleanReason = reason.trim();
  let rows = [];

  try {
    await mongoose.connection.transaction(async (session) => {
      const first = await StockIncident.findById(id).session(session);
      if (!first) throw ApiError.notFound('Incident not found.');
      if (first.status !== 'posted') throw new ApiError(422, 'This incident has already been reversed.');

      const batch = await StockIncident.find({ batchToken: first.batchToken, status: 'posted' }).session(session);
      rows = [];

      for (const row of batch) {
        // eslint-disable-next-line no-await-in-loop
        if (row.stockAdjusted && row.product) await restoreStock(row, session);

        row.status = 'reversed';
        row.reversedBy = user._id;
        row.reversedAt = new Date();
        row.reverseReason = cleanReason;
        // eslint-disable-next-line no-await-in-loop
        await row.save({ session });
        rows.push(row);
      }

      const orderIds = [...new Set(batch.map((row) => row.order).filter(Boolean).map(String))];
      for (const orderId of orderIds) {
        // eslint-disable-next-line no-await-in-loop
        await restoreOrder(orderId, first.number, cleanReason, user, session);
      }
    });
  } catch (err) {
    if (err instanceof ApiError) throw err;
    console.error('Stock incident reversal failed', id, err);
    throw new ApiError(422, `Could not reverse the incident: ${err.message}`);
  }

  return rows;
}