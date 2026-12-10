const env = import.meta.env;

/** The Firebase web app config. Public identifiers: the same values Laravel puts in its service worker. */
export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};

/** Web Push certificate (public key) from Firebase console > Project settings > Cloud Messaging. */
export const vapidKey = env.VITE_FIREBASE_VAPID_KEY;

export const isPushConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    firebaseConfig.messagingSenderId &&
    firebaseConfig.appId &&
    vapidKey
);