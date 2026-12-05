import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { getSetting } from './settingsService.js';
import { dhakaToday } from '../utils/dhaka.js';

/**
 * {prefix}{YY}{MM}{6 random digits}, e.g. prefix "LS" in Sep 2026 -> LS2609483027.
 * The prefix comes from the "order_prefix" setting. A unique index on orderNumber
 * is the final safety net if two requests ever pick the same number.
 */
export async function generateOrderNumber() {
  const prefix = String(await getSetting('order_prefix', 'ORD')).toUpperCase();
  const today = dhakaToday(); // YYYY-MM-DD
  const yearMonth = today.slice(2, 4) + today.slice(5, 7);

  // Looked up lazily: the Order model imports this file, so a static import would be circular.
  const Order = mongoose.model('Order');

  for (let attempt = 0; attempt < 10; attempt += 1) {
    const random = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
    const candidate = `${prefix}${yearMonth}${random}`;
    // eslint-disable-next-line no-await-in-loop
    if (!(await Order.exists({ orderNumber: candidate }))) return candidate;
  }
  throw new Error('Could not generate a unique order number');
}