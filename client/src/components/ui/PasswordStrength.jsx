import { getPasswordLevel } from '@/lib/validators';
import { cn } from '@/lib/utils';

const LABELS = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'];
const BAR_COLORS = ['bg-slate-200', 'bg-red-500', 'bg-amber-500', 'bg-lime-500', 'bg-emerald-500'];
const TEXT_COLORS = ['text-red-600', 'text-red-600', 'text-amber-600', 'text-lime-600', 'text-emerald-600'];

export default function PasswordStrength({ password }) {
  if (!password) return null;

  const level = getPasswordLevel(password);

  return (
    <div className="mt-2" aria-live="polite">
      <div className="flex gap-1">
        {[1, 2, 3, 4].map((segment) => (
          <span
            key={segment}
            className={cn(
              'h-1 flex-1 rounded-full transition-colors',
              segment <= level ? BAR_COLORS[level] : 'bg-slate-200'
            )}
          />
        ))}
      </div>
      <p className="mt-1 text-xs text-slate-500">
        Strength: <span className={cn('font-semibold', TEXT_COLORS[level])}>{LABELS[level]}</span>
      </p>
    </div>
  );
}