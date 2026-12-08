import axios from 'axios';

const baseURL = import.meta.env.VITE_API_URL || '/api';

/* ------------------------------ access token (memory only) ------------------------------ */

let accessToken = null;

export const tokenStore = {
  get: () => accessToken,
  set: (token) => {
    accessToken = token || null;
  },
};

/* The auth provider registers this so a failed refresh can sign the UI out. */
let sessionExpiredHandler = null;

export const setSessionExpiredHandler = (handler) => {
  sessionExpiredHandler = handler;
};

/* ------------------------------------ axios instances ------------------------------------ */

export const api = axios.create({
  baseURL,
  withCredentials: true,
  timeout: 20_000,
  headers: { Accept: 'application/json' },
});

// No interceptors here: used for the refresh call itself so it can never loop.
const bare = axios.create({
  baseURL,
  withCredentials: true,
  timeout: 20_000,
  headers: { Accept: 'application/json' },
});

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

/* ------------------------------------- token refresh ------------------------------------- */

let refreshPromise = null;

/**
 * Exchanges the httpOnly refresh cookie for a new access token and returns the user.
 * Concurrent callers share one request (StrictMode, parallel 401s, ...).
 */
export function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = bare
      .post('/auth/refresh')
      .then((response) => {
        const { user, accessToken: token } = response.data.data;
        tokenStore.set(token);
        return user;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

// Endpoints where a 401 means "wrong credentials / no session", never "token expired".
const AUTH_ENDPOINTS = /^\/auth\/(login|register|refresh|logout)/;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const status = error.response?.status;

    if (status !== 401 || !original || original._retry || AUTH_ENDPOINTS.test(original.url ?? '')) {
      return Promise.reject(error);
    }

    original._retry = true;

    try {
      await refreshSession();
      original.headers.Authorization = `Bearer ${tokenStore.get()}`;
      return api(original);
    } catch {
      tokenStore.set(null);
      sessionExpiredHandler?.();
      return Promise.reject(error);
    }
  }
);