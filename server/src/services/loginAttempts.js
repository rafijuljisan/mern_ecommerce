import { LoginAttempt } from '../models/LoginAttempt.js';

/** { ip, userAgent } taken from an Express request. */
export const requestInfo = (req) => ({
  ip: req.ip ?? null,
  userAgent: String(req.get?.('user-agent') ?? '').slice(0, 500) || null,
});

/**
 * Records one login attempt (Laravel LoginRequest::logAttempt()).
 * Never throws: monitoring must not be able to break signing in.
 */
export async function recordLoginAttempt({ user = null, email, status, reason = null, channel = 'web', context = {} }) {
  try {
    await LoginAttempt.create({
      user: user?._id ?? null,
      email: String(email ?? '').slice(0, 255) || '(unknown)',
      ipAddress: context.ip ?? null,
      userAgent: context.userAgent ?? null,
      status,
      reason,
      channel,
    });
  } catch (err) {
    console.warn('Login attempt not recorded:', err.message);
  }
}