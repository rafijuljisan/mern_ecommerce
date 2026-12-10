/* eslint-disable no-undef */
/**
 * Firebase Cloud Messaging service worker. It must be served from the site root.
 * The Firebase web config arrives in the query string it was registered with (see src/lib/webPush.js),
 * so this static file needs no build step. The values are public identifiers, not secrets.
 */
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');

const params = new URL(self.location.href).searchParams;

firebase.initializeApp({
  apiKey: params.get('apiKey'),
  authDomain: params.get('authDomain') || undefined,
  projectId: params.get('projectId'),
  messagingSenderId: params.get('messagingSenderId'),
  appId: params.get('appId'),
});

// Initialising messaging is enough: pushes that carry a "notification" block (ours always do) are shown
// automatically, and their click target is the webpush.fcm_options.link the server sets.
firebase.messaging();

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

// Click handler only for notifications shown by our own code. The ones the SDK shows are handled by the SDK.
self.addEventListener('notificationclick', (event) => {
  const data = event.notification.data || {};

  if (data.FCM_MSG || !data.link) return;

  event.notification.close();

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      for (const client of windows) {
        if (client.url === data.link && 'focus' in client) return client.focus();
      }
      return self.clients.openWindow(data.link);
    })
  );
});