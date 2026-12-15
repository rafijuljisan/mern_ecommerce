import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

/** The storefront's .sf-btn with a busy state. variant: primary | ghost | danger. size: sm | lg. */
export default function LoadingButton({ loading = false, variant = 'primary', size, block = false, className, children, type = 'button', disabled, ...rest }) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'sf-btn',
        `sf-btn--${variant}`,
        size && `sf-btn--${size}`,
        block && 'sf-btn--block',
        'disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0',
        className
      )}
      {...rest}
    >
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}
