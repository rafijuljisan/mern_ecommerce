export const PERIODS = [
  { id: 'daily', label: 'Today' },
  { id: 'weekly', label: 'This week' },
  { id: 'monthly', label: 'This month' },
  { id: 'yearly', label: 'This year' },
  { id: 'custom', label: 'Custom' },
];

export const BASES = [
  { id: 'sales', label: 'All sales', hint: 'Every order except cancelled and returned' },
  { id: 'paid', label: 'Paid only', hint: 'Only orders marked as paid' },
];

export const VISITOR_RANGES = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: '7 days' },
  { id: '30d', label: '30 days' },
];

/** One colour per traffic source key, used by the donut, the dots and the bars. */
const SOURCE_COLORS = {
  facebook_ads: '#1877f2',
  tiktok_ads: '#0f172a',
  google_ads: '#ea4335',
  messenger_ads: '#0099ff',
  messenger: '#38bdf8',
  whatsapp: '#22c55e',
  phone: '#64748b',
  facebook_organic: '#60a5fa',
  instagram_organic: '#e1306c',
  tiktok_organic: '#475569',
  youtube: '#ef4444',
  google_organic: '#f59e0b',
  email: '#8b5cf6',
  referral: '#14b8a6',
  direct: '#6366f1',
  manual_other: '#94a3b8',
  unknown: '#cbd5e1',
};

export const sourceColor = (key) => SOURCE_COLORS[key] ?? '#94a3b8';