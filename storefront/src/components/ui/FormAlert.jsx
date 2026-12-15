import { AlertCircle, CheckCircle2, Info, TriangleAlert } from 'lucide-react';
import { cn } from '@/lib/utils';

const ICONS = { error: AlertCircle, success: CheckCircle2, info: Info, warn: TriangleAlert };

/** Inline message for a form or card. variant: error | success | info | warn. */
export default function FormAlert({ variant = 'error', className, children }) {
  const Icon = ICONS[variant];

  return (
    <div role={variant === 'error' ? 'alert' : 'status'} className={cn('ac-alert', `ac-alert--${variant}`, className)}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
