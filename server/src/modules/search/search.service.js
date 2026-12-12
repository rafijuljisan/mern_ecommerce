import { Category } from '../../models/Category.js';
import { Coupon } from '../../models/Coupon.js';
import { Order } from '../../models/Order.js';
import { Product } from '../../models/Product.js';
import { User } from '../../models/User.js';
import { isGuestEmail } from '../../services/customerResolver.js';
import { CUSTOMER_FILTER } from '../../utils/accountFilters.js';
import { normalizeBdPhone } from '../../utils/bdPhone.js';
import { escapeRegex } from '../../utils/escapeRegex.js';

export const MIN_QUERY_LENGTH = 2;
const LIMIT = 5;

/** Staff = anyone who can enter the admin panel (super admin, a role, or direct permissions). */
const STAFF_FILTER = {
  $or: [{ isAdmin: true }, { role: { $ne: null } }, { 'permissions.0': { $exists: true } }],
};

const newestFirst = { createdAt: -1, _id: -1 };

/* ------------------------------------------------------------------ sections ------------------------------------------------------------------ */

async function searchOrders(q, rx) {
  const or = ['orderNumber', 'customerName', 'customerEmail', 'customerPhone', 'consignmentId', 'trackingNumber'].map(
    (field) => ({ [field]: rx })
  );

  const phone = normalizeBdPhone(q); // "+880 1712-345678" still finds 01712345678
  if (phone) or.push({ customerPhone: phone });

  // Order ID: exact match only, and only when the input is purely numeric.
  if (/^\d{1,12}$/.test(q)) or.push({ numericId: Number(q) });

  const rows = await Order.find({ $or: or })
    .select('orderNumber customerName customerPhone consignmentId total status createdAt')
    .sort(newestFirst)
    .limit(LIMIT)
    .lean();

  return rows.map((order) => ({
    id: String(order._id),
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    customerPhone: order.customerPhone ?? null,
    consignmentId: order.consignmentId ?? null,
    total: order.total,
    status: order.status,
  }));
}

async function searchProducts(q, rx) {
  const or = [{ name: rx }, { slug: rx }, { tags: rx }, { 'variants.sku': rx }];

  const categories = await Category.find({ name: rx }).select('_id').limit(50).lean();
  if (categories.length) {
    const ids = categories.map((category) => category._id);
    or.push({ category: { $in: ids } }, { categories: { $in: ids } });
  }

  const rows = await Product.find({ $or: or })
    .select('name slug category basePrice discountPrice isActive status images stockQuantity trackStock')
    .populate('category', 'name')
    .sort(newestFirst)
    .limit(LIMIT)
    .lean();

  return rows.map((product) => {
    const image = product.images?.find((item) => item.isPrimary) ?? product.images?.[0] ?? null;
    const hasDiscount = product.discountPrice != null && product.discountPrice < product.basePrice;

    return {
      id: String(product._id),
      name: product.name,
      slug: product.slug,
      category: product.category?.name ?? null,
      image: image?.file ?? null,
      price: hasDiscount ? product.discountPrice : product.basePrice,
      comparePrice: hasDiscount ? product.basePrice : null,
      isActive: product.isActive,
      status: product.status,
      outOfStock: Boolean(product.trackStock) && product.stockQuantity <= 0,
    };
  });
}

async function searchCustomers(q, rx) {
  const or = [{ name: rx }, { email: rx }, { phone: rx }];
  const phone = normalizeBdPhone(q);
  if (phone) or.push({ phone });

  const users = await User.find({ $and: [CUSTOMER_FILTER, { $or: or }] })
    .select('name email phone avatar createdAt')
    .sort(newestFirst)
    .limit(LIMIT)
    .lean();

  if (users.length === 0) return [];

  const counts = await Order.aggregate([
    { $match: { user: { $in: users.map((user) => user._id) } } },
    { $group: { _id: '$user', orders: { $sum: 1 } } },
  ]);
  const ordersByUser = new Map(counts.map((row) => [String(row._id), row.orders]));

  return users.map((user) => {
    const guest = isGuestEmail(user.email);
    return {
      id: String(user._id),
      name: user.name,
      email: guest ? null : user.email, // never show the guest placeholder
      phone: user.phone ?? null,
      avatar: user.avatar ?? null,
      isGuest: guest,
      orders: ordersByUser.get(String(user._id)) ?? 0,
    };
  });
}

async function searchCategories(_q, rx) {
  const rows = await Category.find({ $or: [{ name: rx }, { slug: rx }] })
    .select('name slug isActive')
    .sort({ name: 1, _id: 1 })
    .limit(LIMIT)
    .lean();

  return rows.map((category) => ({
    id: String(category._id),
    name: category.name,
    slug: category.slug,
    isActive: category.isActive,
  }));
}

async function searchCoupons(_q, rx) {
  const rows = await Coupon.find({ code: rx }).select('code type value isActive').sort(newestFirst).limit(LIMIT).lean();

  return rows.map((coupon) => ({
    id: String(coupon._id),
    code: coupon.code,
    type: coupon.type,
    value: coupon.value,
    isActive: coupon.isActive,
  }));
}

async function searchStaff(_q, rx) {
  const rows = await User.find({ $and: [STAFF_FILTER, { $or: [{ name: rx }, { email: rx }, { phone: rx }] }] })
    .select('name email phone avatar isAdmin role')
    .populate('role', 'name')
    .sort({ name: 1, _id: 1 })
    .limit(LIMIT)
    .lean();

  return rows.map((user) => ({
    id: String(user._id),
    name: user.name,
    email: user.email,
    avatar: user.avatar ?? null,
    role: user.role?.name ?? (user.isAdmin ? 'Super admin' : null),
  }));
}

/** Each section is only searched (and returned) when the user holds its permission. */
const SECTIONS = [
  { key: 'orders', permission: 'orders.view', run: searchOrders },
  { key: 'products', permission: 'products.view', run: searchProducts },
  { key: 'customers', permission: 'customers.view', run: searchCustomers },
  { key: 'categories', permission: 'categories.view', run: searchCategories },
  { key: 'coupons', permission: 'coupons.view', run: searchCoupons },
  { key: 'staff', permission: 'settings.view', run: searchStaff },
];

export async function globalSearch(rawQuery, user) {
  const q = String(rawQuery ?? '').trim();
  const allowed = SECTIONS.filter((section) => user.can(section.permission));

  if (q.length < MIN_QUERY_LENGTH) {
    return { query: q, results: Object.fromEntries(allowed.map((section) => [section.key, []])) };
  }

  const rx = new RegExp(escapeRegex(q), 'i');
  const lists = await Promise.all(allowed.map((section) => section.run(q, rx)));

  return { query: q, results: Object.fromEntries(allowed.map((section, index) => [section.key, lists[index]])) };
}