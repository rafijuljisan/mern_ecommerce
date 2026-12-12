import { api } from '@/lib/api';

export const LOGIN_ATTEMPTS_KEY = ['admin', 'login-attempts'];

/** Resolves { items, meta }. */
export async function fetchLoginAttempts(params) {
  const { data } = await api.get('/admin/login-attempts', { params });
  return { items: data.data, meta: data.meta };
}

/** { last24h: { success, failed, locked }, suspiciousIps: [{ ip, attempts, accounts, lastAt }] } */
export async function fetchLoginAttemptSummary() {
  const { data } = await api.get('/admin/login-attempts/summary');
  return data.data;
}