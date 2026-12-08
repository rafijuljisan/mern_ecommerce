/**
 * Small in-process TTL cache. Stands in for Laravel's Cache facade for the short-lived
 * values used here (geo lookups, courier history, sessions). It resets on restart.
 */
const MAX_ENTRIES = 5000;
const store = new Map();

export function cacheGet(key) {
  const hit = store.get(key);
  if (!hit) return undefined;
  if (hit.expires <= Date.now()) {
    store.delete(key);
    return undefined;
  }
  return hit.value;
}

export function cacheSet(key, value, ttlMs) {
  if (store.size >= MAX_ENTRIES) store.delete(store.keys().next().value); // drop the oldest
  store.set(key, { value, expires: Date.now() + ttlMs });
  return value;
}

export const cacheForget = (key) => store.delete(key);
export const cacheHas = (key) => cacheGet(key) !== undefined;

/** Cache::remember(): nothing is stored when the loader throws. */
export async function cacheRemember(key, ttlMs, loader) {
  const hit = cacheGet(key);
  if (hit !== undefined) return hit;
  return cacheSet(key, await loader(), ttlMs);
}