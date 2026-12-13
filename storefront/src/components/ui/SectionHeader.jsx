import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Eyebrow + title on the left, "View all" on the right. `children` renders extra content next to the title (e.g. a countdown). */
export default function SectionHeader({ eyebrow, title, href, linkLabel = 'View all', children, className }) {
  return (
    <div className={cn('mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 sm:mb-8', className)}>
      <div className="min-w-0">
        {eyebrow && <p className="sf-eyebrow mb-1.5">{eyebrow}</p>}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h2 className="text-2xl sm:text-3xl">{title}</h2>
          {children}
        </div>
      </div>

      {href && (
        <Link to={href} className="sf-more group">
          {linkLabel}
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}