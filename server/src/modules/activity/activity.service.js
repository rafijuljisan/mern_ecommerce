import mongoose from 'mongoose';
import { ActivityLog } from '../../models/ActivityLog.js';
import { User } from '../../models/User.js';
import { dhakaBounds } from '../../utils/dhaka.js';
import { buildMeta } from '../../utils/pagination.js';
import { presentActivity } from './activity.presenter.js';

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function buildFilter(q) {
  const filter = {};

  if (q.search) {
    const rx = new RegExp(escapeRegex(q.search), 'i');
    filter.$or = [
      { description: rx },
      { logName: rx },
      { subjectLabel: rx },
      { subjectType: rx },
      { causerName: rx },
    ];
  }

  if (q.causer) filter.causer = new mongoose.Types.ObjectId(q.causer);
  if (q.logName) filter.logName = q.logName;

  const bounds = dhakaBounds(q.from, q.to);
  if (bounds.from || bounds.to) {
    filter.createdAt = {
      ...(bounds.from ? { $gte: bounds.from } : {}),
      ...(bounds.to ? { $lte: bounds.to } : {}),
    };
  }

  return filter;
}

export async function list(q) {
  const filter = buildFilter(q);

  const [rows, total] = await Promise.all([
    ActivityLog.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((q.page - 1) * q.limit)
      .limit(q.limit)
      .lean(),
    ActivityLog.countDocuments(filter),
  ]);

  return { items: rows.map(presentActivity), meta: buildMeta(q.page, q.limit, total) };
}

/** Options for the Module and User dropdowns. */
export async function filters() {
  const [logNames, causerIds] = await Promise.all([
    ActivityLog.distinct('logName'),
    ActivityLog.distinct('causer'),
  ]);

  const users = await User.find({ _id: { $in: causerIds.filter(Boolean) } })
    .select('name email')
    .sort({ name: 1 })
    .lean();

  return {
    logNames: logNames.filter(Boolean).sort(),
    causers: users.map((u) => ({ id: String(u._id), name: u.name, email: u.email })),
  };
}