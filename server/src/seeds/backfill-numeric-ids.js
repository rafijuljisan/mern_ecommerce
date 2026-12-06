/**
 * Gives integer ids to documents created before the numericId plugin existed (test data).
 *   docker compose exec api node src/seeds/backfill-numeric-ids.js
 * Safe to re-run. Migrated MySQL data gets its original ids from the migration script instead.
 */
import { connectDB, disconnectDB } from '../config/db.js';
import { nextIds } from '../utils/sequence.js';
import { User } from '../models/User.js';
import { Order } from '../models/Order.js';
import { OrderNote } from '../models/OrderNote.js';
import { Product } from '../models/Product.js';
import { ShippingZone } from '../models/ShippingZone.js';
import { IncompleteOrder } from '../models/IncompleteOrder.js';

async function backfill(Model) {
  const missing = await Model.find({ numericId: { $exists: false } }).sort({ _id: 1 }).select('_id').lean();
  if (!missing.length) return 0;

  const first = await nextIds(Model.modelName, missing.length);
  await Model.bulkWrite(
    missing.map((doc, i) => ({ updateOne: { filter: { _id: doc._id }, update: { $set: { numericId: first + i } } } }))
  );
  return missing.length;
}

async function backfillOrderItems() {
  const orders = await Order.find({ 'items.numericId': { $exists: false }, 'items.0': { $exists: true } }).select('items').lean();
  let count = 0;

  for (const order of orders) {
    const missing = order.items.map((item, index) => ({ item, index })).filter(({ item }) => item.numericId == null);
    // eslint-disable-next-line no-await-in-loop
    const first = await nextIds('OrderItem', missing.length);
    const $set = {};
    missing.forEach(({ index }, i) => {
      $set[`items.${index}.numericId`] = first + i;
    });
    // eslint-disable-next-line no-await-in-loop
    await Order.updateOne({ _id: order._id }, { $set });
    count += missing.length;
  }
  return count;
}

async function run() {
  await connectDB();

  for (const Model of [User, Order, OrderNote, Product, ShippingZone, IncompleteOrder]) {
    // eslint-disable-next-line no-await-in-loop
    console.log(`${Model.modelName}: ${await backfill(Model)} updated`);
  }
  console.log(`OrderItem: ${await backfillOrderItems()} updated`);

  await disconnectDB();
}

run().catch(async (err) => {
  console.error(err);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
