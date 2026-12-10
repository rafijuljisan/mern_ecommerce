import { registerDeviceToken, unregisterDeviceToken } from '@/api/devices';
import { firebaseConfig, isPushConfigured, vapidKey } from '@/config/firebase';

const TOKEN_KEY = 'likeyshop.webPushToken';
const OPT_OUT_KEY = 'likeyshop.webPushOff';
const SW_PATH = '/firebase-messaging-sw.js';

function readStorage(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Storage is blocked (private mode): alerts still work for this session.
  }
}

/** Needs HTTPS (localhost counts), service workers and the Push API. */
export const isPushSupported = () =>
  typeof window !== 'undefined' &&
  window.isSecureContext &&
  'serviceWorker' in navigator &&
  'PushManager' in window &&
  'Notification' in window;

/** True after the person turned alerts off here: the silent re-registration must not undo that. */
export const isPushOptedOut = () => readStorage(OPT_OUT_KEY) === '1';

/* ------------------------------- Firebase (loaded on demand) ------------------------------- */

let messagingPromise = null;

/** firebase/app + firebase/messaging are only downloaded once someone actually uses push. */
function loadMessaging() {
  if (!messagingPromise) {
    messagingPromise = Promise.all([import('firebase/app'), import('firebase/messaging')]).then(async ([app, messaging]) => {
      if (!(await messaging.isSupported())) throw new Error('This browser does not support push notifications.');

      const firebaseApp = app.getApps().length ? app.getApp() : app.initializeApp(firebaseConfig);
      return { messaging, instance: messaging.getMessaging(firebaseApp) };
    });

    messagingPromise.catch(() => {
      messagingPromise = null; // let the next attempt retry
    });
  }

  return messagingPromise;
}

function registerServiceWorker() {
  const query = new URLSearchParams(Object.entries(firebaseConfig).filter(([, value]) => value)).toString();
  return navigator.serviceWorker.register(`${SW_PATH}?${query}`, { scope: '/' });
}

async function fetchToken() {
  const { messaging, instance } = await loadMessaging();
  const registration = await registerServiceWorker();
  const token = await messaging.getToken(instance, { vapidKey, serviceWorkerRegistration: registration });

  if (!token) throw new Error('Firebase did not return a notification token.');
  return token;
}

/* ----------------------------------------- actions ----------------------------------------- */

/** Saves this browser's token for the signed-in admin. Notification permission must already be granted. */
export async function syncPush() {
  const token = await fetchToken();
  await registerDeviceToken(token);
  writeStorage(TOKEN_KEY, token);
  return token;
}

/** Asks for permission (call it straight from a click), then registers. Resolves the permission state. */
export async function enablePush() {
  if (!isPushSupported() || !isPushConfigured) throw new Error('Desktop alerts are not available here.');

  // First await on purpose: the permission prompt needs the click that started this.
  const permission = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
  if (permission !== 'granted') return permission;

  await syncPush();
  writeStorage(OPT_OUT_KEY, null);
  return permission;
}

/** Turns alerts off for this browser: removes it from the server and revokes the Firebase token. */
export async function disablePush() {
  writeStorage(OPT_OUT_KEY, '1');

  const token = readStorage(TOKEN_KEY);
  if (token) {
    try {
      await unregisterDeviceToken(token);
    } catch {
      // The server drops it by itself the next time Firebase reports the token as invalid.
    }
  }

  try {
    const { messaging, instance } = await loadMessaging();
    await messaging.deleteToken(instance);
  } catch {
    // Already revoked, or never registered.
  }

  writeStorage(TOKEN_KEY, null);
}

/** Used on logout so this browser stops receiving the signed-out admin's alerts. Never throws. */
export async function unregisterPushToken() {
  const token = readStorage(TOKEN_KEY);
  if (!token) return;

  try {
    await unregisterDeviceToken(token);
  } catch {
    // Signing out anyway.
  }
}

/** Calls back for messages that arrive while this tab is open and focused. Resolves the unsubscribe function. */
export async function onForegroundMessage(callback) {
  const { messaging, instance } = await loadMessaging();
  return messaging.onMessage(instance, callback);
}