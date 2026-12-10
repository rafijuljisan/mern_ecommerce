import { useState } from 'react';
import { assetUrl } from '@/lib/assets';
import { initialsOf } from '@/lib/user';
import { cn } from '@/lib/utils';

const SIZES = { sm: 'size-7 text-[11px]', md: 'size-9 text-xs', lg: 'size-12 text-sm' };

/** Round profile picture with an initials fallback (also used when the image fails to load). */
export default function Avatar({ name, src, size = 'md', className }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const url = src && failedSrc !== src ? assetUrl(src, 'thumb') : null;

  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary-100 font-bold text-primary-700',
        SIZES[size],
        className
      )}
    >
      {url ? <img src={url} alt="" className="size-full object-cover" onError={() => setFailedSrc(src)} /> : initialsOf(name)}
    </span>
  );
}