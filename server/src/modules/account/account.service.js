import { Address } from '../../models/Address.js';
import { Order } from '../../models/Order.js';
import { OrderStatusHistory } from '../../models/OrderStatusHistory.js';
import { Product } from '../../models/Product.js';
import { User } from '../../models/User.js';
import { Wishlist } from '../../models/Wishlist.js';
import { ApiError } from '../../utils/ApiError.js';
import { normalizeBdPhone } from '../../utils/bdPhone.js';
import { signAccessToken, signRefreshToken } from '../../utils/tokens.js';
import { deleteImage, imageUrls, saveImage } from '../../services/imageService.js';
import { presentCard } from '../products/presenter.js';
import { toPublicUser } from '../auth/auth.service.js';
import { statusLabel } from '../../config/orderStatus.js';

const fieldError = (field, message) => new ApiError(422, message, [{ field, message }]);

const loadUser = async (id) => User.findById(id).populate('role', 'name slug permissions');

/* ------------------------------------ orders ------------------------------------ */

export async function listOrders(userId) {
  const orders = await Order.find({ user: userId })
    .sort({ createdAt: -1 })
    .select('orderNumber status paymentMethod paymentStatus items subtotal shippingCost discount total shippingZone courier trackingNumber trackingUrl shippingAddress city createdAt')
    .populate('shippingZone', 'name')
    .lean();

  const history = await OrderStatusHistory.find({ order: { $in: orders.map((o) => o._id) } })
    .sort({ createdAt: 1 })
    .select('order status createdAt')
    .lean();
  const byOrder = new Map();
  for (const h of history) {
    const key = String(h.order);
    if (!byOrder.has(key)) byOrder.set(key, []);
    byOrder.get(key).push({ status: h.status, statusLabel: statusLabel(h.status), at: h.createdAt });
  }

  return orders.map((o) => ({
    id: String(o._id),
    orderNumber: o.orderNumber,
    status: o.status,
    statusLabel: statusLabel(o.status),
    paymentMethod: o.paymentMethod ?? null,
    paymentStatus: o.paymentStatus,
    items: (o.items ?? []).map((i) => ({
      productName: i.productName,
      variantName: i.variantName ?? null,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      subtotal: i.subtotal,
    })),
    subtotal: o.subtotal,
    shippingCost: o.shippingCost,
    discount: o.discount ?? 0,
    total: o.total,
    zone: o.shippingZone?.name ?? null,
    address: o.shippingAddress ?? null,
    city: o.city ?? null,
    courier: o.courier ?? null,
    trackingNumber: o.trackingNumber ?? null,
    trackingUrl: o.trackingUrl ?? null,
    history: byOrder.get(String(o._id)) ?? [],
    createdAt: o.createdAt,
  }));
}

/* ------------------------------------ profile ----------------------------------- */

export async function updateProfile(userId, { name, email, phone }) {
  if (await User.exists({ email, _id: { $ne: userId } })) throw fieldError('email', 'This email address is already in use.');

  let normalizedPhone = null;
  if (phone) {
    normalizedPhone = normalizeBdPhone(phone);
    if (!normalizedPhone) throw fieldError('phone', 'Please enter a valid phone number (e.g. 01XXXXXXXXX).');
  }

  await User.updateOne({ _id: userId }, { $set: { name, email, phone: normalizedPhone } });
  return toPublicUser(await loadUser(userId));
}

export async function updateAvatar(userId, file) {
  if (!file) throw ApiError.badRequest('No image was uploaded (use the "files" field)');
  if (file.size > 2 * 1024 * 1024) throw fieldError('avatar', 'The photo must be 2 MB or smaller.');

  let saved;
  try {
    saved = await saveImage(file.buffer, 'avatars');
  } catch {
    throw fieldError('avatar', 'That file is not a valid image.');
  }

  const user = await User.findById(userId);
  const old = user.avatar;
  user.avatar = saved.file;
  await user.save();
  if (old) await deleteImage(old); // never throws; ignores values that are not our image references

  return { avatar: saved.file, avatarUrls: imageUrls(saved.file) };
}

/* ----------------------------------- password ----------------------------------- */

/** Revokes every other session and hands this one a fresh pair of tokens. */
async function rotateSessions(user) {
  user.tokenVersion += 1;
  await user.save();
  const fresh = await loadUser(user._id);
  return { user: toPublicUser(fresh), accessToken: signAccessToken(fresh), refreshToken: signRefreshToken(fresh) };
}

export async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await User.findById(userId).select('+password');

  if (!user.password) throw ApiError.forbidden('This account has no password yet. Use "set password" instead.');
  if (!(await user.comparePassword(currentPassword))) throw fieldError('currentPassword', 'The current password is incorrect.');

  user.password = newPassword;
  return rotateSessions(user);
}

/** For accounts created through social login (no current password required). */
export async function setPassword(userId, { newPassword }) {
  const user = await User.findById(userId).select('+password');

  if (user.password) throw ApiError.forbidden('Password already set. Use the update password form instead.');

  user.password = newPassword;
  return rotateSessions(user);
}

/* ---------------------------------- addresses ----------------------------------- */

export const presentAddress = (a) => ({
  id: String(a._id),
  label: a.label,
  recipientName: a.recipientName,
  phone: a.phone,
  address: a.address,
  city: a.city,
  postalCode: a.postalCode ?? null,
  isDefault: a.isDefault,
});

export async function listAddresses(userId) {
  const rows = await Address.find({ user: userId }).sort({ isDefault: -1, label: 1, _id: 1 }).lean();
  return rows.map(presentAddress);
}

function cleanAddress(input) {
  const phone = normalizeBdPhone(input.phone);
  if (!phone) throw fieldError('phone', 'Please enter a valid phone number (e.g. 01XXXXXXXXX).');
  return { ...input, phone, postalCode: input.postalCode ?? null };
}

export async function createAddress(userId, input) {
  const data = cleanAddress(input);

  if (data.isDefault) await Address.updateMany({ user: userId }, { $set: { isDefault: false } });
  else if ((await Address.countDocuments({ user: userId })) === 0) data.isDefault = true; // the first address is always the default

  return presentAddress((await Address.create({ ...data, user: userId })).toObject());
}

export async function updateAddress(userId, id, input) {
  const address = await Address.findOne({ _id: id, user: userId });
  if (!address) throw ApiError.notFound('Address not found');

  const data = cleanAddress(input);
  if (data.isDefault) await Address.updateMany({ user: userId }, { $set: { isDefault: false } });

  address.set(data);
  await address.save();
  return presentAddress(address.toObject());
}

export async function deleteAddress(userId, id) {
  const address = await Address.findOne({ _id: id, user: userId });
  if (!address) throw ApiError.notFound('Address not found');

  await address.deleteOne();

  if (address.isDefault) {
    const next = await Address.findOne({ user: userId }).sort({ _id: 1 });
    if (next) {
      next.isDefault = true;
      await next.save();
    }
  }
}

export async function setDefaultAddress(userId, id) {
  const address = await Address.findOne({ _id: id, user: userId });
  if (!address) throw ApiError.notFound('Address not found');

  await Address.updateMany({ user: userId }, { $set: { isDefault: false } });
  address.isDefault = true;
  await address.save();
  return presentAddress(address.toObject());
}

/* ----------------------------------- wishlist ----------------------------------- */

export async function listWishlist(userId) {
  const rows = await Wishlist.find({ user: userId }).sort({ createdAt: -1 }).lean();
  const products = await Product.find({ _id: { $in: rows.map((r) => r.product) } }).select('-description -faqs').lean();
  const byId = new Map(products.map((p) => [String(p._id), p]));
  // Products deleted since they were saved are skipped.
  return rows.map((r) => byId.get(String(r.product))).filter(Boolean).map((p) => presentCard(p));
}

export async function wishlistIds(userId) {
  const rows = await Wishlist.find({ user: userId }).select('product').lean();
  return rows.map((r) => String(r.product));
}

export async function addToWishlist(userId, productId) {
  if (!(await Product.exists({ _id: productId }))) throw ApiError.notFound('Product not found');
  await Wishlist.updateOne({ user: userId, product: productId }, { $setOnInsert: { user: userId, product: productId } }, { upsert: true });
}

export async function removeFromWishlist(userId, productId) {
  await Wishlist.deleteOne({ user: userId, product: productId });
}

/* ------------------------------ account deletion -------------------------------- */

export async function requestDeletion(userId, confirmText) {
  if (confirmText !== 'DELETE') throw fieldError('confirmText', 'Type DELETE exactly to confirm.');
  await User.updateOne({ _id: userId }, { $set: { deletionRequestedAt: new Date() } });
}