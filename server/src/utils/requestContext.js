import { AsyncLocalStorage } from 'node:async_hooks';

const storage = new AsyncLocalStorage();

/** Runs fn with the given actor ({ userId, name, ip }) available to everything it calls. */
export function runWithActor(actor, fn) {
  return storage.run(actor, fn);
}

/** The acting user for the current request, or null for system work (webhooks, cron, jobs). */
export function getActor() {
  return storage.getStore() ?? null;
}