import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import { cn } from '@/lib/utils';

const VARIANTS = {
  error: { box: 'border-red-200 bg-red-50 text-red-800', icon: AlertCircle, iconColor: 'text-red-500' },
  success: { box: 'border-emerald-200 bg-emerald-50 text-emerald-800', icon: CheckCircle2, iconColor: 'text-emerald-500' },
  info: { box: 'border-sky-200 bg-sky-50 text-sky-800', icon: Info, iconColor: 'text-sky-500' },
};

export default function Alert({ variant = 'info', className, children }) {
  const { box, icon: Icon, iconColor } = VARIANTS[variant];

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={cn('flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm', box, className)}
    >
      <Icon className={cn('mt-0.5 size-4 shrink-0', iconColor)} aria-hidden="true" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}