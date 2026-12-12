import { Address } from '../models/Address.js';
import { ApiToken } from '../models/ApiToken.js';
import { ChatParticipant } from '../models/ChatParticipant.js';
import { DeviceToken } from '../models/DeviceToken.js';
import { Notification } from '../models/Notification.js';
import { Order } from '../models/Order.js';
import { PasswordToken } from '../models/PasswordToken.js';
import { ProductReview } from '../models/ProductReview.js';
import { Wishlist } from '../models/Wishlist.js';
import { ApiError } from '../utils/ApiError.js';
import { deleteImage } from './imageService.js';

/**
 * Permanently deletes an account and its personal data. Accounts with orders are refused.
 * History (order notes, status history, chat messages, activity log) keeps its entries:
 * those references are nullable and store the name. Returns { name, email }.
 */
export async function deleteUserAccount(user, { ordersMessage } = {}) {
  if (await Order.exists({ user: user._id })) {
    throw ApiError.conflict(ordersMessage ?? `${user.name} has orders and cannot be deleted.`);
  }

  const snapshot = { name: user.name, email: user.email, avatar: user.avatar ?? null };
  await user.deleteOne();

  const owned = { user: user._id };
  const results = await Promise.allSettled([
    ApiToken.deleteMany(owned),
    DeviceToken.deleteMany(owned),
    Address.deleteMany(owned),
    Wishlist.deleteMany(owned),
    ChatParticipant.deleteMany(owned),
    PasswordToken.deleteMany(owned),
    Notification.deleteMany({ notifiable: user._id }),
    // Reviews stay on the product (they store the reviewer's name); only the link to the account goes.
    ProductReview.updateMany(owned, { $set: { user: null } }),
  ]);

  for (const result of results) {
    if (result.status === 'rejected') console.warn('Account cleanup step failed:', result.reason?.message);
  }

  await deleteImage(snapshot.avatar);
  return { name: snapshot.name, email: snapshot.email };
}