import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

/** Fades and lifts its children into view once, when they scroll on screen. Honors reduced-motion. */
export default function Reveal({ as: Tag = 'div', delay = 0, className, children, ...props }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;

    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(true);
      return undefined;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true);
          observer.disconnect();
        }
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.06 }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <Tag ref={ref} className={cn('sf-reveal', shown && 'is-in', className)} style={{ '--sf-delay': `${delay}ms` }} {...props}>
      {children}
    </Tag>
  );
}