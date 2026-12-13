import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { ChevronDown, MessageCircle, Phone, X, Zap } from 'lucide-react';
import Logo from '@/components/layout/Logo';
import { NAV_LEADING, NAV_TRAILING } from '@/config/navigation';
import useBodyLock from '@/hooks/useBodyLock';
import useCategories from '@/hooks/useCategories';
import useSettings from '@/hooks/useSettings';
import { cn } from '@/lib/utils';

const linkClass = 'flex items-center gap-2 rounded-control px-3 py-3 text-[15px] font-semibold text-ink transition-colors hover:bg-sunken aria-[current=page]:bg-accent-50 aria-[current=page]:text-accent-ink';

/** Slide-in menu for phones: all links, categories with expandable sub-categories, contact shortcuts. */
export default function MobileDrawer({ open, onClose }) {
  const { pathname } = useLocation();
  const { menu } = useCategories();
  const { settings } = useSettings();
  const { phone, name } = settings.store;
  const { whatsapp } = settings.social;
  const [expanded, setExpanded] = useState(null);

  useBodyLock(open);

  useEffect(() => {
    onClose();
  }, [pathname, onClose]);

  useEffect(() => {
    if (!open) return undefined;

    const onKey = (event) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <div className={cn('fixed inset-0 z-[55] md:hidden', !open && 'pointer-events-none')} inert={!open}>
      <div
        className={cn('absolute inset-0 bg-black/55 backdrop-blur-[2px] transition-opacity duration-300', open ? 'opacity-100' : 'opacity-0')}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`${name} menu`}
        className={cn(
          'absolute inset-y-0 left-0 flex w-[88%] max-w-sm flex-col bg-[var(--sf-pop)] shadow-pop transition-transform duration-300 ease-out',
          open ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-line px-4">
          <Logo />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="-mr-2 inline-flex size-10 items-center justify-center rounded-control text-ink-soft transition hover:bg-sunken hover:text-ink"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto p-3" aria-label="Menu">
          {NAV_LEADING.map((link) => (
            <NavLink key={link.to} to={link.to} end className={linkClass}>
              {link.label}
            </NavLink>
          ))}

          {menu.map((category) =>
            category.children.length > 0 ? (
              <div key={category.id}>
                <div className="flex items-center">
                  <NavLink to={`/category/${category.slug}`} className={cn(linkClass, 'flex-1')}>
                    {category.name}
                  </NavLink>
                  <button
                    type="button"
                    aria-expanded={expanded === category.id}
                    aria-label={`${category.name} subcategories`}
                    onClick={() => setExpanded((current) => (current === category.id ? null : category.id))}
                    className="inline-flex size-11 items-center justify-center rounded-control text-ink-soft transition hover:bg-sunken"
                  >
                    <ChevronDown className={cn('size-4 transition-transform', expanded === category.id && 'rotate-180')} aria-hidden="true" />
                  </button>
                </div>
                {expanded === category.id && (
                  <div className="mb-1 ml-3 space-y-0.5 border-l border-line pl-2">
                    {category.children.map((child) => (
                      <NavLink key={child.id} to={`/category/${child.slug}`} className={cn(linkClass, 'py-2.5 text-sm font-medium text-ink-soft')}>
                        {child.name}
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <NavLink key={category.id} to={`/category/${category.slug}`} className={linkClass}>
                {category.name}
              </NavLink>
            )
          )}

          <div className="my-2 h-px bg-line" />

          {NAV_TRAILING.map((link) => (
            <NavLink key={link.to} to={link.to} className={cn(linkClass, link.flash && 'text-accent-ink')}>
              {link.flash && <Zap className="size-4" aria-hidden="true" />}
              {link.label}
            </NavLink>
          ))}
        </nav>

        {(phone || whatsapp) && (
          <div className="grid shrink-0 gap-2 border-t border-line p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {phone && (
              <a
                href={`tel:${phone}`}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-control bg-accent text-sm font-semibold text-on-accent"
              >
                <Phone className="size-4" aria-hidden="true" />
                Call {phone}
              </a>
            )}
            {whatsapp && (
              <a
                href={`https://wa.me/${whatsapp.replace(/\D/g, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-control border border-line-strong text-sm font-semibold text-ink"
              >
                <MessageCircle className="size-4" aria-hidden="true" />
                WhatsApp
              </a>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}