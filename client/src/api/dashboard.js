import { api } from '@/lib/api';

export async function fetchDashboard() {
  const { data } = await api.get('/admin/dashboard');
  return data.data;
}