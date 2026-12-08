/** Full class names so Tailwind always generates them. Keys match the colours in config/orderStatus.js. */
const STYLES = {
  amber: { pill: 'bg-amber-50 text-amber-700 ring-amber-600/20', bar: 'bg-amber-500' },
  sky: { pill: 'bg-sky-50 text-sky-700 ring-sky-600/20', bar: 'bg-sky-500' },
  slate: { pill: 'bg-slate-100 text-slate-700 ring-slate-500/20', bar: 'bg-slate-500' },
  blue: { pill: 'bg-blue-50 text-blue-700 ring-blue-600/20', bar: 'bg-blue-500' },
  indigo: { pill: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20', bar: 'bg-indigo-500' },
  purple: { pill: 'bg-purple-50 text-purple-700 ring-purple-600/20', bar: 'bg-purple-500' },
  green: { pill: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20', bar: 'bg-emerald-500' },
  orange: { pill: 'bg-orange-50 text-orange-700 ring-orange-600/20', bar: 'bg-orange-500' },
  rose: { pill: 'bg-rose-50 text-rose-700 ring-rose-600/20', bar: 'bg-rose-500' },
  red: { pill: 'bg-red-50 text-red-700 ring-red-600/20', bar: 'bg-red-500' },
  gray: { pill: 'bg-gray-100 text-gray-700 ring-gray-500/20', bar: 'bg-gray-500' },
};

export const statusStyle = (color) => STYLES[color] ?? STYLES.gray;