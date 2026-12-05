import { Setting } from '../models/Setting.js';

const TTL_MS = 30_000;
let cache = null;
let loadedAt = 0;

async function load() {
  if (cache && Date.now() - loadedAt < TTL_MS) return cache;
  const rows = await Setting.find().lean();
  cache = new Map(rows.map((r) => [r.key, r]));
  loadedAt = Date.now();
  return cache;
}

export const invalidateSettingsCache = () => {
  cache = null;
};

/** Equivalent of Laravel's Setting::get($key, $default). */
export async function getSetting(key, fallback = null) {
  const map = await load();
  return map.has(key) ? map.get(key).value : fallback;
}

const truthy = new Set([true, 1, '1', 'true', 'yes', 'on']);

/** Laravel stored flags as "1"/"0" strings; accept those as well as real booleans. */
export async function getBoolSetting(key, fallback = false) {
  const value = await getSetting(key, null);
  if (value === null || value === undefined || value === '') return fallback;
  return truthy.has(typeof value === 'string' ? value.toLowerCase() : value);
}

export async function listSettings() {
  const map = await load();
  return [...map.values()]
    .sort((a, b) => a.key.localeCompare(b.key))
    .map((s) => ({ key: s.key, value: s.value, isPublic: s.isPublic }));
}

/** Only settings flagged isPublic — safe to expose to the storefront. */
export async function getPublicSettings() {
  const map = await load();
  return Object.fromEntries([...map.values()].filter((s) => s.isPublic).map((s) => [s.key, s.value]));
}

export async function setSettings(entries) {
  await Setting.bulkWrite(
    entries.map(({ key, value, isPublic }) => ({
      updateOne: {
        filter: { key },
        update:
          isPublic === undefined
            ? { $set: { value }, $setOnInsert: { isPublic: false } }
            : { $set: { value, isPublic } },
        upsert: true,
      },
    }))
  );
  invalidateSettingsCache();
}

/** Creates a setting only if it does not exist yet (used by the seed). */
export async function ensureSetting(key, value, isPublic = false) {
  await Setting.updateOne({ key }, { $setOnInsert: { value, isPublic } }, { upsert: true });
  invalidateSettingsCache();
}
