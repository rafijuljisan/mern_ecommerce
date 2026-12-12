import { LoginAttempt } from '../../models/LoginAttempt.js';
import { dhakaBounds } from '../../utils/dhaka.js';
import { escapeRegex } from '../../utils/escapeRegex.js';
import { buildMeta } from '../../utils/pagination.js';
import { describeUserAgent } from '../../utils/userAgent.js';

const SUSPICIOUS_MIN_FAILURES = 3;

function present(attempt) {
  return {
    id: String(attempt._id),
    email: attempt.email,
    user: attempt.user ? { id: String(attempt.user._id), name: attempt.user.name } : null,
    ip: attempt.ipAddress ?? null,
    status: attempt.status,
    reason: attempt.reason ?? null,
    channel: attempt.channel ?? 'web',
    device: describeUserAgent(attempt.userAgent),
    userAgent: attempt.userAgent ?? null,
    createdAt: attempt.createdAt,
  };
}

export async function listAttempts({ page, limit, search, status, channel, from, to }) {
  const filter = {};

  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ email: rx }, { ipAddress: rx }];
  }
  if (status) filter.status = status;
  if (channel) filter.channel = channel;

  // Dates are Dhaka calendar days, like everywhere else in the panel.
  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = dhakaBounds(from, from).from;
    if (to) filter.createdAt.$lte = dhakaBounds(to, to).to;
  }

  const [rows, total] = await Promise.all([
    LoginAttempt.find(filter)
      .populate('user', 'name')
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    LoginAttempt.countDocuments(filter),
  ]);

  return { items: rows.map(present), meta: buildMeta(page, limit, total) };
}

/** Last 24 hours: counts per status and IPs with repeated failures (possible guessing). */
export async function attemptSummary() {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [byStatus, suspicious] = await Promise.all([
    LoginAttempt.aggregate([{ $match: { createdAt: { $gte: since } } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    LoginAttempt.aggregate([
      { $match: { createdAt: { $gte: since }, status: { $in: ['failed', 'locked'] }, ipAddress: { $ne: null } } },
      { $group: { _id: '$ipAddress', attempts: { $sum: 1 }, emails: { $addToSet: '$email' }, lastAt: { $max: '$createdAt' } } },
      { $match: { attempts: { $gte: SUSPICIOUS_MIN_FAILURES } } },
      { $sort: { attempts: -1, lastAt: -1 } },
      { $limit: 5 },
    ]),
  ]);

  const count = (status) => byStatus.find((row) => row._id === status)?.count ?? 0;

  return {
    last24h: { success: count('success'), failed: count('failed'), locked: count('locked') },
    suspiciousIps: suspicious.map((row) => ({
      ip: row._id,
      attempts: row.attempts,
      accounts: row.emails.length,
      lastAt: row.lastAt,
    })),
  };
}