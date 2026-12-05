import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const PURPOSE = 'order-view';

/**
 * Short-lived token returned when an order is placed. It lets a guest open their own
 * "order success" page (Laravel kept the order id in the session for this).
 */
export const signOrderToken = (orderId) =>
  jwt.sign({ oid: String(orderId), purpose: PURPOSE }, env.JWT_ACCESS_SECRET, { expiresIn: '2d' });

/** Returns the order id the token grants access to, or null if it is missing/invalid/expired. */
export function verifyOrderToken(token) {
  if (!token) return null;
  try {
    const payload = jwt.verify(String(token), env.JWT_ACCESS_SECRET);
    return payload.purpose === PURPOSE ? payload.oid : null;
  } catch {
    return null;
  }
}