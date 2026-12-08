import { ShoppingBag } from 'lucide-react';
import { APP_NAME } from '@/config/app';
import { cn } from '@/lib/utils';

export default function BrandMark({ tone = 'light', className }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <span className="flex size-9 items-center justify-center rounded-xl bg-primary-600 text-white shadow-lg shadow-primary-600/30">
        <ShoppingBag className="size-5" aria-hidden="true" />
      </span>
      <span className={cn('text-lg font-bold tracking-tight', tone === 'dark' ? 'text-white' : 'text-slate-900')}>
        {APP_NAME}
      </span>
    </div>
  );
}