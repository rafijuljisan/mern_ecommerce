import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Filled variants share the sidebar's active-item gradient (700 → 600 → 500).
 * Border-only variants keep the same hue so the two families read as one set.
 */
const VARIANTS = {
  primary: cn(
    'bg-gradient-to-r from-primary-700 via-primary-600 to-primary-500 text-white',
    'shadow-sm shadow-primary-600/30',
    'enabled:hover:shadow-md enabled:hover:shadow-primary-600/40 enabled:hover:brightness-110 enabled:active:brightness-95',
    'focus-visible:ring-primary-500/60'
  ),
  secondary: cn(
    'border border-primary-600 bg-white text-primary-700',
    'enabled:hover:bg-primary-50 enabled:hover:border-primary-700 enabled:hover:text-primary-800 enabled:active:bg-primary-100',
    'focus-visible:ring-primary-500/60'
  ),
  ghost: cn(
    'text-slate-600',
    'enabled:hover:bg-primary-50 enabled:hover:text-primary-700 enabled:active:bg-primary-100',
    'focus-visible:ring-primary-500/60'
  ),
  danger: cn(
    'bg-gradient-to-r from-red-700 via-red-600 to-red-500 text-white',
    'shadow-sm shadow-red-600/30',
    'enabled:hover:shadow-md enabled:hover:shadow-red-600/40 enabled:hover:brightness-110 enabled:active:brightness-95',
    'focus-visible:ring-red-500/60'
  ),
  'danger-outline': cn(
    'border border-red-600 bg-white text-red-700',
    'enabled:hover:bg-red-50 enabled:hover:border-red-700 enabled:hover:text-red-800 enabled:active:bg-red-100',
    'focus-visible:ring-red-500/60'
  ),
};

const SIZES = {
  sm: 'h-8 gap-1.5 px-2.5 text-[13px]',
  md: 'h-10 gap-2 px-3.5 text-sm',
  lg: 'h-11 gap-2 px-4 text-sm',
};

export default function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  type = 'button',
  className,
  children,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex select-none items-center justify-center whitespace-nowrap rounded-md font-semibold',
        'transition-[background-color,border-color,color,box-shadow,filter,transform] duration-150 ease-out motion-reduce:transition-none',
        'enabled:active:translate-y-px motion-reduce:enabled:active:translate-y-0',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1',
        'disabled:cursor-not-allowed disabled:opacity-60 disabled:shadow-none',
        VARIANTS[variant] ?? VARIANTS.primary,
        SIZES[size] ?? SIZES.md,
        className
      )}
      {...props}
    >
      {loading && <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
      {children}
    </button>
  );
}