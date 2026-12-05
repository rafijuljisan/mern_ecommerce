/**
 * Creates a few demo orders so the admin orders API can be tried before checkout exists.
 *   docker compose exec api node src/seeds/demo-orders.js
 * Safe to re-run: previous demo orders (notes = "demo-seed") are replaced.
 */
import { connectDB, disconnectDB } from '../config/db.js';
import { Order } from '../models/Order.js';
import { OrderStatusHistory } from '../models/OrderStatusHistory.js';
import { OrderNote } from '../models/OrderNote.js';
import { Product } from '../models/Product.js';

const MARK = 'demo-seed';

const DEMOS = [
  { name: 'Rahim Uddin', phone: '01711000001', city: 'Dhaka', status: 'pending', method: 'cod', qty: 2 },
  { name: 'Karim Hossain', phone: '01711000002', city: 'Chattogram', status: 'processing', method: 'cod', qty: 1, confirmed: true },
  { name: 'Salma Akter', phone: '01711000003', city: 'Sylhet', status: 'shipped', method: 'cod', qty: 3, courier: 'steadfast' },
  { name: 'Nasrin Jahan', phone: '01711000004', city: 'Khulna', status: 'delivered', method: 'bkash', qty: 1, courier: 'carrybee', paid: true },
  { name: 'Test Fraud', phone: '01711000005', city: 'Dhaka', status: 'pending', method: 'cod', qty: 5, flagged: true },
];

async function run() {
  await connectDB();

  const old = await Order.find({ notes: MARK }).select('_id').lean();
  const oldIds = old.map((o) => o._id);
  await Promise.all([
    OrderNote.deleteMany({ order: { $in: oldIds } }),
    OrderStatusHistory.deleteMany({ order: { $in: oldIds } }),
    Order.deleteMany({ _id: { $in: oldIds } }),
  ]);

  const product = await Product.findOne({ isActive: true }).lean();
  const unitPrice = product ? (product.discountPrice ?? product.basePrice) : 500;

  for (const d of DEMOS) {
    const subtotal = unitPrice * d.qty;
    const shippingCost = 80;
    const order = await Order.create({
      customerName: d.name,
      customerPhone: d.phone,
      shippingAddress: `House 1, Road 2, ${d.city}`,
      city: d.city,
      items: [
        {
          product: product?._id ?? null,
          productName: product?.name ?? 'Demo product',
          quantity: d.qty,
          unitPrice,
          subtotal,
        },
      ],
      subtotal,
      shippingCost,
      total: subtotal + shippingCost,
      status: d.status,
      paymentMethod: d.method,
      paymentStatus: d.paid ? 'paid' : 'unpaid',
      courier: d.courier ?? null,
      consignmentId: d.courier ? `DEMO${d.phone.slice(-4)}` : null,
      isFlagged: Boolean(d.flagged),
      flagReasons: d.flagged ? ['Duplicate phone number', 'Too many orders from this IP'] : [],
      confirmedAt: d.confirmed ? new Date() : null,
      trafficSource: 'facebook',
      notes: MARK,
    });

    await OrderStatusHistory.create({ order: order._id, status: 'pending', note: 'Order placed by customer' });
    console.log(`Created ${order.orderNumber}  ${d.status}`);
  }

  await disconnectDB();
}

run().catch(async (err) => {
  console.error(err);
  await disconnectDB().catch(() => {});
  process.exit(1);
});