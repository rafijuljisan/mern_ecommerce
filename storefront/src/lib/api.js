import axios from 'axios';

const baseURL = import.meta.env.VITE_API_URL || '/api';

/** Public storefront API client. Customer sign-in (access token + refresh) is added with the checkout step. */
export const api = axios.create({
  baseURL,
  withCredentials: true,
  timeout: 20_000,
  headers: { Accept: 'application/json' },
});