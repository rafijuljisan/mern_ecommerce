import { Order } from '../models/Order.js';
import { FraudList } from '../models/FraudList.js';
import { antifraud } from '../config/antifraud.js';

const chars = (text) => [...text].length; // like mb_strlen

/**
 * Heuristic gibberish detector (no external API). Catches a single repeated character and,
 * for Latin-only text, words of 4+ letters with no vowel. Other scripts (e.g. Bangla) are
 * not pattern-checked: a reliable rule without an external service isn't feasible.
 */
export function isGibberish(text) {
  const value = String(text ?? '').trim();
  if (value === '') return true;

  if (/^(.)\1{4,}$/u.test(value)) return true;

  if (/^[a-zA-Z\s]+$/.test(value)) {
    for (const word of value.split(/\s+/)) {
      if (word.length >= 4 && !/[aeiou]/i.test(word)) return true;
    }
  }
  return false;
}

/** Returns an error message, or null when the name looks fine. */
export function validateName(name) {
  const value = String(name ?? '').trim();
  if (chars(value) < 3) return 'Please enter your full name.';
  if (/^[0-9\s]+$/u.test(value)) return 'Please enter a valid name.';
  if (isGibberish(value)) return 'Please enter a valid name.';
  return null;
}

/** Returns an error message, or null when the address looks fine. */
export function validateAddress(address) {
  const value = String(address ?? '').trim();
  if (chars(value) < 8) return 'Please enter a more detailed address (house, road, area).';
  if (isGibberish(value)) return 'Please enter a valid address.';
  return null;
}

const onList = (phone, listType) => FraudList.exists({ type: 'phone', listType, value: phone });

/**
 * Non-blocking checks run AFTER an order is saved: blacklist, orders per IP, duplicate order.
 * A whitelisted phone is never flagged. Never throws: a failure here must not affect the order.
 *
 * Like Laravel, the IP count includes the order that was just saved, so with a limit of 3
 * the third order from one IP inside the window is the first to be flagged.
 */
export async function evaluate({ phone = '', address = '', ip = '', excludeOrderId = null }) {
  try {
    if (phone && (await onList(phone, 'whitelist'))) {
      return { flagged: false, reasons: [], blacklisted: false, whitelisted: true };
    }

    const reasons = [];

    const blacklisted = Boolean(phone) && Boolean(await onList(phone, 'blacklist'));
    if (blacklisted) reasons.push('Phone number is on the blacklist.');

    if (ip) {
      const since = new Date(Date.now() - antifraud.ipOrderWindowHours * 3600_000);
      const count = await Order.countDocuments({ ipAddress: ip, createdAt: { $gte: since } });
      if (count >= antifraud.ipOrderLimit) {
        reasons.push(`Exceeded order limit from this IP (${count} orders in ${antifraud.ipOrderWindowHours}h).`);
      }
    }

    if (phone && address) {
      const since = new Date(Date.now() - antifraud.duplicateWindowMinutes * 60_000);
      const duplicate = await Order.exists({
        customerPhone: phone,
        shippingAddress: address,
        createdAt: { $gte: since },
        ...(excludeOrderId ? { _id: { $ne: excludeOrderId } } : {}),
      });
      if (duplicate) {
        reasons.push(`Duplicate order (same phone & address within ${antifraud.duplicateWindowMinutes} minutes).`);
      }
    }

    return { flagged: reasons.length > 0, reasons, blacklisted, whitelisted: false };
  } catch (err) {
    console.warn('fraudGuard.evaluate failed:', err.message);
    return { flagged: false, reasons: [], blacklisted: false, whitelisted: false };
  }
}