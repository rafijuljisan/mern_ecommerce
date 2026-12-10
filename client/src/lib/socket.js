import { io } from 'socket.io-client';
import { refreshSession, tokenStore } from '@/lib/api';

/** Event names shared with the server (server/src/services/realtime.js). */
export const CHAT_EVENTS = Object.freeze({
  message: 'chat:message',
  messageUpdated: 'chat:message-updated',
  messageDeleted: 'chat:message-deleted',
  read: 'chat:read',
  conversation: 'chat:conversation',
  typing: 'chat:typing',
});

const MAX_REAUTH = 3;

let socket = null;
let connected = false;
let reauthAttempts = 0;
const listeners = new Set();

function setConnected(value) {
  if (connected === value) return;
  connected = value;
  listeners.forEach((listener) => listener());
}

export const subscribeConnection = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const isSocketConnected = () => connected;

/** Same origin as the page in development (Vite proxy); in production derived from VITE_API_URL, or VITE_SOCKET_URL. */
function socketOrigin() {
  const explicit = import.meta.env.VITE_SOCKET_URL;
  if (explicit) return explicit;

  const api = import.meta.env.VITE_API_URL || '/api';
  return /^https?:\/\//i.test(api) ? new URL(api).origin : undefined;
}

/** The server ends a socket when its access token expires (or the token was rejected): refresh it and reconnect. */
async function reauthenticate() {
  if (reauthAttempts >= MAX_REAUTH) return;
  reauthAttempts += 1;

  try {
    await refreshSession();
    socket.connect();
  } catch {
    // Signed out: the auth provider reacts on the next API call.
  }
}

function createSocket() {
  const options = { path: '/socket.io', autoConnect: false, auth: (callback) => callback({ token: tokenStore.get() }) };
  const origin = socketOrigin();
  const instance = origin ? io(origin, options) : io(options);

  instance.on('connect', () => {
    reauthAttempts = 0;
    setConnected(true);
  });
  instance.on('disconnect', (reason) => {
    setConnected(false);
    if (reason === 'io server disconnect') reauthenticate();
  });
  instance.on('connect_error', (error) => {
    setConnected(false);
    if (error.message === 'unauthorized') reauthenticate();
  });

  return instance;
}

/** One shared socket for the whole app. Safe to call from several components. */
export function connectSocket() {
  socket ??= createSocket();
  if (!socket.active) socket.connect();
  return socket;
}

export function disconnectSocket() {
  socket?.disconnect();
  setConnected(false);
}