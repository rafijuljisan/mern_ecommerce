import { Address } from '../../models/Address.js';
import { Order } from '../../models/Order.js';
import { User } from '../../models/User.js';
import { deleteUserAccount } from '../../services/accountDeletion.js';
import { logActivity } from '../../services/activityLog.js';
import { GUEST_EMAIL_DOMAIN, isGuestEmail } from '../../services/customerResolver.js';
import { CUSTOMER_FILTER, isStaffAccount } from '../../utils/accountFilters.js';
import { ApiError } from '../../utils/ApiError.js';
import { normalizeBdPhone } from '../../utils/bdPhone.js';
import { dhakaBounds, dhakaToday } from '../../utils/dhaka.js';
import { escapeRegex } from '../../utils/escapeRegex.js';
import { round2 } from '../../utils/money.js';
import { buildMeta } from '../../utils/pagination.js';
import { presentOrderRow } from '../orders/orders.presenter.js';
import { HEAVY_LIST_FIELDS } from '../orders/orders.service.js';

const GUEST_RX = new RegExp(`${escapeRegex(GUEST_EMAIL_DOMAIN)}$`, 'i');
const MAX_ADDRESSES = 20;
const SORTS = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  name: { name: 1, _id: 1 },
};
const LIST_FIELDS =
  'name email phone address avatar provider emailVerifiedAt deletionRequestedAt isAdmin role permissions createdAt updatedAt';

// Outcome groups for spend and breakdown figures.
const DELIVERED = ['delivered'];
const FAILED = ['returning', 'returned', 'lost'];
const CANCELLED = ['cancelled'];

const fieldError = (field, message) => new ApiError(422, message, [{ field, message }]);

const audit = (event, user, description, properties = {}) =>
  logActivity({
    logName: 'customer',
    event,
    description,
    subject: { type: 'User', id: user._id, label: user.name },
    properties,
  });

/* ----------------------------------------------------------- presenters ----------------------------------------------------------- */

const EMPTY_SUMMARY = { orders: 0, orderValue: 0, spent: 0, lastOrderAt: null };

function presentCustomer(user, summary = EMPTY_SUMMARY) {
  const guest = isGuestEmail(user.email);
  return {
    id: String(user._id),
    name: user.name,
    email: guest ? null : user.email, // never show the guest placeholder
    isGuest: guest,
    phone: user.phone ?? null,
    address: user.address ?? null,
    avatar: user.avatar ?? null,
    provider: user.provider ?? null,
    emailVerified: Boolean(user.emailVerifiedAt),
    deletionRequestedAt: user.deletionRequestedAt ?? null,
    orders: summary.orders,
    orderValue: round2(summary.orderValue),
    spent: round2(summary.spent),
    lastOrderAt: summary.lastOrderAt ?? null,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

const presentAddress = (a) => ({
  id: String(a._id),
  label: a.label,
  recipientName: a.recipientName,
  phone: a.phone,
  address: a.address,
  city: a.city,
  postalCode: a.postalCode ?? null,
  isDefault: Boolean(a.isDefault),
  updatedAt: a.updatedAt,
});

/* ----------------------------------------------------------- helpers ----------------------------------------------------------- */

async function summariesFor(userIds) {
  if (userIds.length === 0) return new Map();

  const rows = await Order.aggregate([
    { $match: { user: { $in: userIds } } },
    {
      $group: {
        _id: '$user',
        orders: { $sum: 1 },
        orderValue: { $sum: { $cond: [{ $in: ['$status', CANCELLED] }, 0, '$total'] } },
        spent: { $sum: { $cond: [{ $in: ['$status', DELIVERED] }, '$total', 0] } },
        lastOrderAt: { $max: '$createdAt' },
      },
    },
  ]);

  return new Map(rows.map((row) => [String(row._id), row]));
}

function buildStats(rows) {
  const countOf = (statuses) => rows.filter((row) => statuses.includes(row._id)).reduce((sum, row) => sum + row.count, 0);
  const valueWhere = (test) => rows.filter((row) => test(row._id)).reduce((sum, row) => sum + row.value, 0);

  const orders = rows.reduce((sum, row) => sum + row.count, 0);
  const delivered = countOf(DELIVERED);
  const failed = countOf(FAILED);
  const cancelled = countOf(CANCELLED);
  const spent = valueWhere((status) => DELIVERED.includes(status));
  const orderValue = valueWhere((status) => !CANCELLED.includes(status));
  const settled = delivered + failed + cancelled;

  const firsts = rows.map((row) => row.first?.getTime()).filter(Boolean);
  const lasts = rows.map((row) => row.last?.getTime()).filter(Boolean);

  return {
    orders,
    delivered,
    inProgress: orders - delivered - failed - cancelled,
    failed,
    cancelled,
    spent: round2(spent),
    orderValue: round2(orderValue),
    averageOrder: delivered ? round2(spent / delivered) : 0,
    successRate: settled ? Math.round((delivered / settled) * 100) : null,
    firstOrderAt: firsts.length ? new Date(Math.min(...firsts)) : null,
    lastOrderAt: lasts.length ? new Date(Math.max(...lasts)) : null,
  };
}

/** Distinct delivery addresses used on this customer's orders, newest first. */
async function orderAddresses(userId) {
  const rows = await Order.aggregate([
    { $match: { user: userId, shippingAddress: { $nin: [null, ''] } } },
    { $sort: { createdAt: -1 } },
    {
      $group: {
        _id: {
          address: { $toLower: { $trim: { input: '$shippingAddress' } } },
          city: { $toLower: { $trim: { input: { $ifNull: ['$city', ''] } } } },
        },
        address: { $first: '$shippingAddress' },
        city: { $first: '$city' },
        postalCode: { $first: '$postalCode' },
        recipientName: { $first: '$customerName' },
        phone: { $first: '$customerPhone' },
        orders: { $sum: 1 },
        lastUsedAt: { $first: '$createdAt' },
      },
    },
    { $sort: { lastUsedAt: -1 } },
    { $limit: 10 },
  ]);

  return rows.map((row) => ({
    address: row.address,
    city: row.city ?? null,
    postalCode: row.postalCode ?? null,
    recipientName: row.recipientName ?? null,
    phone: row.phone ?? null,
    orders: row.orders,
    lastUsedAt: row.lastUsedAt,
  }));
}

async function findUserOrFail(id) {
  const user = await User.findById(id);
  if (!user) throw ApiError.notFound('Customer not found');
  return user;
}

/** Profile edits and deletion: staff accounts are managed on the Staff page only. */
async function findEditableCustomer(id) {
  const user = await findUserOrFail(id);
  if (isStaffAccount(user)) throw ApiError.forbidden('This is a staff account. Manage it from the Staff page.');
  return user;
}

async function saveUser(user) {
  try {
    await user.save();
  } catch (err) {
    if (err?.code === 11000) throw fieldError('email', 'This email is already used by another account');
    throw err;
  }
}

function duplicatePhoneError(other) {
  return new ApiError(
    409,
    `This number already belongs to ${other.name}. Checkout matches customers by phone, so their orders could be linked to either account.`,
    [
      {
        field: 'phone',
        message: `Already used by ${other.name}`,
        code: 'duplicate_phone',
        otherId: String(other._id),
        otherName: other.name,
      },
    ]
  );
}

const editableSnapshot = (user) => ({
  name: user.name,
  email: user.email,
  phone: user.phone ?? null,
  address: user.address ?? null,
});

const pick = (source, keys) => Object.fromEntries(keys.map((key) => [key, source[key]]));

/* ----------------------------------------------------------- queries ----------------------------------------------------------- */

export async function listCustomers({ page, limit, search, type, sort }) {
  const and = [CUSTOMER_FILTER];

  if (type === 'guest') and.push({ email: GUEST_RX });
  if (type === 'registered') and.push({ email: { $not: GUEST_RX } });

  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    const or = [{ name: rx }, { email: rx }, { phone: rx }];
    const phone = normalizeBdPhone(search); // "+880 1712-345678" still finds 01712345678
    if (phone) or.push({ phone });
    and.push({ $or: or });
  }

  const filter = { $and: and };

  const [users, total] = await Promise.all([
    User.find(filter)
      .select(LIST_FIELDS)
      .sort(SORTS[sort] ?? SORTS.newest)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  const summaries = await summariesFor(users.map((user) => user._id));

  return {
    items: users.map((user) => presentCustomer(user, summaries.get(String(user._id)))),
    meta: buildMeta(page, limit, total),
  };
}

export async function customerStats() {
  const today = dhakaBounds(dhakaToday(), dhakaToday());

  const [total, newToday, guests, withOrders] = await Promise.all([
    User.countDocuments(CUSTOMER_FILTER),
    User.countDocuments({ ...CUSTOMER_FILTER, createdAt: { $gte: today.from, $lte: today.to } }),
    User.countDocuments({ ...CUSTOMER_FILTER, email: GUEST_RX }),
    Order.aggregate([
      { $match: { user: { $ne: null } } },
      { $group: { _id: '$user' } },
      {
        $lookup: {
          from: User.collection.name,
          let: { uid: '$_id' },
          pipeline: [{ $match: { $expr: { $eq: ['$_id', '$$uid'] } } }, { $match: CUSTOMER_FILTER }, { $project: { _id: 1 } }],
          as: 'customer',
        },
      },
      { $match: { 'customer.0': { $exists: true } } },
      { $count: 'n' },
    ]),
  ]);

  return { total, newToday, guests, registered: total - guests, withOrders: withOrders[0]?.n ?? 0 };
}

export async function getCustomer(id) {
  const user = await User.findById(id).lean();
  if (!user) throw ApiError.notFound('Customer not found');

  const [byStatus, addresses, fromOrders] = await Promise.all([
    Order.aggregate([
      { $match: { user: user._id } },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          value: { $sum: '$total' },
          first: { $min: '$createdAt' },
          last: { $max: '$createdAt' },
        },
      },
    ]),
    Address.find({ user: user._id }).sort({ isDefault: -1, updatedAt: -1 }).lean(),
    orderAddresses(user._id),
  ]);

  const stats = buildStats(byStatus);

  return {
    ...presentCustomer(user, stats),
    isStaff: isStaffAccount(user),
    stats,
    addresses: addresses.map(presentAddress),
    orderAddresses: fromOrders,
  };
}

export async function listCustomerOrders(id, { page, limit, status }) {
  if (!(await User.exists({ _id: id }))) throw ApiError.notFound('Customer not found');

  const filter = { user: id, ...(status ? { status } : {}) };

  const [rows, total] = await Promise.all([
    Order.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select(HEAVY_LIST_FIELDS)
      .populate('confirmedBy', 'name')
      .lean(),
    Order.countDocuments(filter),
  ]);

  return { items: rows.map(presentOrderRow), meta: buildMeta(page, limit, total) };
}

/* ----------------------------------------------------------- profile ----------------------------------------------------------- */

export async function updateCustomer(id, input) {
  const user = await findEditableCustomer(id);
  const before = editableSnapshot(user);
  const guest = isGuestEmail(user.email);

  user.name = input.name;

  // Registered customers need an email; a guest may stay without one (keeps the placeholder).
  if (input.email) {
    if (GUEST_RX.test(input.email)) throw fieldError('email', 'Enter a real email address');
    if (input.email !== user.email && (await User.exists({ email: input.email, _id: { $ne: user._id } }))) {
      throw fieldError('email', 'This email is already used by another account');
    }
    user.email = input.email;
  } else if (!guest) {
    throw fieldError('email', 'Email is required for registered customers');
  }

  if (input.phone !== (user.phone ?? null)) {
    if (input.phone && !input.allowDuplicatePhone) {
      const other = await User.findOne({ phone: input.phone, _id: { $ne: user._id } }).select('name').lean();
      if (other) throw duplicatePhoneError(other);
    }
    user.phone = input.phone ?? undefined;
  }

  user.address = input.address ?? undefined;

  await saveUser(user);

  const after = editableSnapshot(user);
  const changed = Object.keys(after).filter((key) => before[key] !== after[key]);
  if (changed.length) {
    await audit('updated', user, 'Updated customer details', {
      old: pick(before, changed),
      attributes: pick(after, changed),
      ...(input.allowDuplicatePhone && changed.includes('phone') ? { duplicatePhoneAccepted: true } : {}),
    });
  }

  return getCustomer(user._id);
}

export async function deleteCustomer(id) {
  const user = await findEditableCustomer(id);
  const deleted = await deleteUserAccount(user, {
    ordersMessage: `${user.name} has orders and cannot be deleted. Their order history must be kept.`,
  });

  await audit('deleted', user, 'Permanently deleted a customer account', {
    old: { name: deleted.name, email: isGuestEmail(deleted.email) ? null : deleted.email },
  });

  return deleted;
}

/* ----------------------------------------------------------- address book ----------------------------------------------------------- */

async function findAddressOrFail(customerId, addressId) {
  const address = await Address.findOne({ _id: addressId, user: customerId });
  if (!address) throw ApiError.notFound('Address not found');
  return address;
}

const clearDefault = (userId, exceptId = null) =>
  Address.updateMany({ user: userId, ...(exceptId ? { _id: { $ne: exceptId } } : {}) }, { $set: { isDefault: false } });

/** After the default is removed, the most recently updated address becomes the default. */
async function promoteNewestDefault(userId) {
  const next = await Address.findOne({ user: userId }).sort({ updatedAt: -1 });
  if (next && !next.isDefault) {
    next.isDefault = true;
    await next.save();
  }
}

const ADDRESS_FIELDS = ['label', 'recipientName', 'phone', 'address', 'city', 'postalCode'];

export async function createAddress(customerId, data) {
  const user = await findUserOrFail(customerId);

  const count = await Address.countDocuments({ user: user._id });
  if (count >= MAX_ADDRESSES) throw new ApiError(422, `A customer can have at most ${MAX_ADDRESSES} saved addresses`);

  const makeDefault = data.isDefault || count === 0;
  if (makeDefault) await clearDefault(user._id);

  const address = await Address.create({ ...pick(data, ADDRESS_FIELDS), user: user._id, isDefault: makeDefault });

  await audit('address_added', user, 'Added a saved address', { attributes: pick(data, ['label', 'address', 'city']) });
  return presentAddress(address);
}

export async function updateAddress(customerId, addressId, data) {
  const user = await findUserOrFail(customerId);
  const address = await findAddressOrFail(user._id, addressId);
  const before = pick(address, ADDRESS_FIELDS);

  Object.assign(address, pick(data, ADDRESS_FIELDS));

  // Turning "default" off is done by choosing another default, so false is ignored here.
  if (data.isDefault && !address.isDefault) {
    await clearDefault(user._id, address._id);
    address.isDefault = true;
  }

  await address.save();

  const after = pick(address, ADDRESS_FIELDS);
  const changed = ADDRESS_FIELDS.filter((key) => before[key] !== after[key]);
  if (changed.length) {
    await audit('address_updated', user, 'Updated a saved address', { old: pick(before, changed), attributes: pick(after, changed) });
  }

  return presentAddress(address);
}

export async function setDefaultAddress(customerId, addressId) {
  const user = await findUserOrFail(customerId);
  const address = await findAddressOrFail(user._id, addressId);

  if (!address.isDefault) {
    await clearDefault(user._id, address._id);
    address.isDefault = true;
    await address.save();
  }

  return presentAddress(address);
}

export async function deleteAddress(customerId, addressId) {
  const user = await findUserOrFail(customerId);
  const address = await findAddressOrFail(user._id, addressId);
  const wasDefault = address.isDefault;

  await address.deleteOne();
  if (wasDefault) await promoteNewestDefault(user._id);

  await audit('address_deleted', user, 'Deleted a saved address', { old: pick(address, ['label', 'address', 'city']) });
}