import { ActivityLog } from '../models/ActivityLog.js';
import { getActor } from '../utils/requestContext.js';
import { ACTIVITY_NAME_KEYS } from '../config/activityLog.js';

/** Turns any Mongoose/BSON value into plain JSON-safe data. */
export function sanitize(value) {
  if (value === undefined || value === null) return null;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'bigint') return Number(value);

  if (typeof value === 'object') {
    const bson = value._bsontype;
    if (bson === 'Decimal128') return Number(value.toString());
    if (bson === 'ObjectId' || bson === 'ObjectID') return value.toString();
    if (Array.isArray(value)) return value.map(sanitize);
    if (typeof value.toObject === 'function') return sanitize(value.toObject());
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, sanitize(v)]));
  }

  return value;
}

/** First non-empty string among orderNumber / name / title / sku / email. */
export function resolveSubjectLabel(source, keys = ACTIVITY_NAME_KEYS) {
  if (!source) return null;

  for (const key of keys) {
    const value = typeof source.get === 'function' ? source.get(key) : source[key];
    if (typeof value === 'string' && value !== '') return value;
  }
  return null;
}

/**
 * Manual log entry, the equivalent of Laravel's activity()->...->log().
 * Never throws: a logging problem must not break the action being logged.
 *
 * @param {object}  opts
 * @param {string}  [opts.logName]     module name, e.g. 'order', 'finance'
 * @param {string}  [opts.event]       created | updated | deleted | any custom string
 * @param {string}  [opts.description] shown as a note when it differs from the event
 * @param {object}  [opts.subject]     a Mongoose document, or { type, id, label }
 * @param {object}  [opts.properties]  { attributes, old, ...details }
 * @param {object}  [opts.causer]      { id, name }. Defaults to the current request's user.
 * @param {object}  [opts.session]     Mongoose session, to log inside a transaction
 */
export async function logActivity({
  logName = 'default',
  event = null,
  description = '',
  subject = null,
  properties = {},
  causer,
  session = null,
} = {}) {
  try {
    const actor = getActor();

    let subjectType = null;
    let subjectId = null;
    let subjectLabel = null;

    if (subject) {
      if (subject.constructor?.modelName) {
        subjectType = subject.constructor.modelName;
        subjectId = subject._id ?? null;
        subjectLabel = resolveSubjectLabel(subject);
      } else {
        subjectType = subject.type ?? null;
        subjectId = subject.id ?? null;
        subjectLabel = subject.label ?? null;
      }
    }

    const who =
      causer !== undefined ? causer : actor?.userId ? { id: actor.userId, name: actor.name } : null;

    const entry = {
      logName,
      event,
      description: description || event || '',
      subjectType,
      subjectId,
      subjectLabel,
      causer: who?.id ?? null,
      causerName: who?.name ?? null,
      properties: sanitize({ ...properties, ...(actor?.ip ? { ip: actor.ip } : {}) }),
    };

    await ActivityLog.create([entry], session ? { session } : {});
    return true;
  } catch (err) {
    console.warn('Activity log skipped:', err.message);
    return false;
  }
}