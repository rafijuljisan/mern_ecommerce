import { Counter } from '../models/Counter.js';

/** Reserves `count` consecutive integers and returns the first one. Gaps are fine, duplicates are impossible. */
export async function nextIds(name, count = 1) {
  const doc = await Counter.findOneAndUpdate({ _id: name }, { $inc: { seq: count } }, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true });
  return doc.seq - count + 1;
}

export const nextId = (name) => nextIds(name, 1);

/** Used by the data migration: make sure new ids continue after the highest imported id. */
export async function ensureCounterAtLeast(name, value) {
  await Counter.updateOne({ _id: name }, { $max: { seq: value } }, { upsert: true });
}
