import { isDeepStrictEqual } from 'node:util';
import { logActivity, resolveSubjectLabel, sanitize } from '../../services/activityLog.js';
import { ACTIVITY_NAME_KEYS } from '../../config/activityLog.js';

/**
 * Mongoose version of Spatie's LogsActivity trait
 * (logOnly + logOnlyDirty + dontSubmitEmptyLogs + useLogName).
 *
 *   schema.plugin(activityLogPlugin, { logName: 'order', logOnly: ['status', 'total'] });
 *
 * Logs document.save() (create and update) and document.deleteOne().
 * Bulk calls (updateOne, updateMany, findOneAndUpdate, bulkWrite) skip Mongoose document
 * hooks, so log those with logActivity() from services/activityLog.js.
 */
export function activityLogPlugin(schema, { logName, logOnly, labelKeys = ACTIVITY_NAME_KEYS } = {}) {
  if (!logName || !Array.isArray(logOnly) || logOnly.length === 0) {
    throw new Error('activityLogPlugin needs { logName, logOnly: [...] }');
  }

  const pick = (doc) => {
    const out = {};
    for (const path of logOnly) out[path] = sanitize(doc.get(path));
    return out;
  };

  const subjectOf = (doc) => ({
    type: doc.constructor.modelName,
    id: doc._id,
    label: resolveSubjectLabel(doc, labelKeys),
  });

  // Remember the values as loaded, so an update can show "old vs new".
  schema.post('init', function rememberOriginal() {
    this.$locals.activityOriginal = pick(this);
  });

  schema.pre('save', function collectChanges() {
    if (this.isNew) {
      this.$locals.activityPending = { event: 'created' };
      return;
    }

    const original = this.$locals.activityOriginal ?? {};
    const oldValues = {};
    const newValues = {};

    for (const path of logOnly) {
      if (!this.isModified(path)) continue;

      const current = sanitize(this.get(path));
      const before = original[path] ?? null;
      if (isDeepStrictEqual(before, current)) continue;

      oldValues[path] = before;
      newValues[path] = current;
    }

    this.$locals.activityPending = Object.keys(newValues).length
      ? { event: 'updated', old: oldValues, attributes: newValues }
      : null; // nothing we track changed: no empty log
  });

  schema.post('save', async function writeLog(doc) {
    const pending = doc.$locals.activityPending;
    doc.$locals.activityPending = null;

    const snapshot = pick(doc);
    doc.$locals.activityOriginal = snapshot;

    if (!pending) return;

    await logActivity({
      logName,
      event: pending.event,
      subject: subjectOf(doc),
      properties:
        pending.event === 'created'
          ? { attributes: snapshot }
          : { attributes: pending.attributes, old: pending.old },
      session: doc.$session(),
    });
  });

  schema.post('deleteOne', { document: true, query: false }, async function logDelete(doc) {
    await logActivity({
      logName,
      event: 'deleted',
      subject: subjectOf(doc),
      properties: { old: pick(doc) },
      session: doc.$session(),
    });
  });
}