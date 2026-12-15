import axios from 'axios';

/** Same-origin `/api` in development (Vite proxy) and behind a reverse proxy; set VITE_API_URL to call another origin. */
export const API_BASE = import.meta.env.VITE_API_URL || '/api';

/* ------------------------------------------------ session ------------------------------------------------ */

// The access token lives in memory only; the refresh token is an httpOnly cookie the browser sends by itself.
let accessToken = null;

export const tokenStore = {
  get: () => accessToken,
  set: (token) => {
    accessToken = token || null;
  },
};

/**
 * "This browser probably has a session." Saves an anonymous visitor a pointless /auth/refresh (and a 401 in the
 * console) on every page load. It is only a hint: the cookie decides, and it holds no token.
 */
const HINT_KEY = 'sf:session';

export const sessionHint = {
  has() {
    try {
      return localStorage.getItem(HINT_KEY) === '1';
    } catch {
      return false;
    }
  },
  set() {
    try {
      localStorage.setItem(HINT_KEY, '1');
    } catch {
      /* private mode: the session still works, it just is not restored on reload */
    }
  },
  clear() {
    try {
      localStorage.removeItem(HINT_KEY);
    } catch {
      /* nothing to clear */
    }
  },
};

let sessionExpiredHandler = null;
/** AuthProvider registers what happens when the refresh cookie no longer works. */
export const setSessionExpiredHandler = (handler) => {
  sessionExpiredHandler = handler;
};

/* ------------------------------------------------ clients ------------------------------------------------ */

const defaults = { baseURL: API_BASE, withCredentials: true, timeout: 20_000, headers: { Accept: 'application/json' } };

export const api = axios.create(defaults);

// Used for the refresh call itself, so it can never trigger another refresh.
const bare = axios.create(defaults);

api.interceptors.request.use((config) => {
  // Guests send no token. Public endpoints that look at the caller (checkout, reviews) then treat them as guests.
  if (accessToken && !config.headers.Authorization) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

let refreshing = null;

/** Asks the server for a new access token using the refresh cookie. Parallel callers share one request. */
export function refreshSession() {
  refreshing ??= bare
    .post('/auth/refresh')
    .then(({ data }) => {
      accessToken = data.data.accessToken;
      sessionHint.set();
      return data.data.user;
    })
    .catch((error) => {
      if (error.response?.status === 401) sessionHint.clear();
      throw error;
    })
    .finally(() => {
      refreshing = null;
    });

  return refreshing;
}

// Calls that carry credentials themselves: a 401 from them means "wrong details", not "expired session".
const AUTH_ENDPOINTS = /^\/auth\/(login|register|refresh|logout|two-factor-challenge|forgot-password|password-setup)/;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const { config, response } = error;

    if (response?.status !== 401 || !config || config._retried || AUTH_ENDPOINTS.test(config.url ?? '')) {
      throw error;
    }

    // Only a signed-in session can expire; a guest's 401 is just an error.
    if (!accessToken) throw error;

    config._retried = true;

    try {
      await refreshSession();
    } catch {
      accessToken = null;
      sessionExpiredHandler?.();
      throw error;
    }

    config.headers.Authorization = `Bearer ${accessToken}`;
    return api(config);
  }
);

export default api;
