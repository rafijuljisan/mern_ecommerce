import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { ChevronDown, Zap } from 'lucide-react';
import useCategories from '@/hooks/useCategories';
import { NAV_LEADING, NAV_TRAILING } from '@/config/navigation';
import { cn } from '@/lib/utils';

function CategoryDropdown({ category }) {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const timer = useRef(0);

  const show = () => {
    clearTimeout(timer.current);
    setOpen(true);
  };
  const hide = () => {
    timer.current = setTimeout(() => setOpen(false), 120);
  };

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return undefined;

    const onPointerDown = (event) => !rootRef.current?.contains(event.target) && setOpen(false);
    const onKey = (event) => event.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <div ref={rootRef} className="relative flex items-center" onMouseEnter={show} onMouseLeave={hide}>
      <NavLink to={`/category/${category.slug}`} className={cn('sf-navlink', open && 'is-open')}>
        {category.name}
      </NavLink>
      <button
        type="button"
        className="sf-navcaret"
        aria-expanded={open}
        aria-label={`${category.name} subcategories`}
        onClick={() => setOpen((value) => !value)}
      >
        <ChevronDown className="size-3.5" aria-hidden="true" />
      </button>

      {open && (
        <div className="sf-pop sf-pop-in absolute left-0 top-full z-50 min-w-56 p-1.5">
          <NavLink
            to={`/category/${category.slug}`}
            className="block rounded-control px-3 py-2 text-sm font-bold text-accent-ink transition-colors hover:bg-sunken"
          >
            All {category.name}
          </NavLink>
          <div className="my-1 h-px bg-line" />
          {category.children.map((child) => (
            <NavLink
              key={child.id}
              to={`/category/${child.slug}`}
              className="block rounded-control px-3 py-2 text-sm font-medium text-ink-soft transition-colors hover:bg-sunken hover:text-ink aria-[current=page]:text-accent-ink"
            >
              {child.name}
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}

/** Desktop category bar: All products, menu categories (with hover sub-menus), then the service links. */
export default function CategoryNav() {
  const { menu } = useCategories();

  return (
    <nav className="sf-nav hidden md:block" aria-label="Categories">
      <div className="sf-container sf-nav__list">
        {NAV_LEADING.map((link) => (
          <NavLink key={link.to} to={link.to} end className="sf-navlink">
            {link.label}
          </NavLink>
        ))}

        {menu.map((category) =>
          category.children.length > 0 ? (
            <CategoryDropdown key={category.id} category={category} />
          ) : (
            <NavLink key={category.id} to={`/category/${category.slug}`} className="sf-navlink">
              {category.name}
            </NavLink>
          )
        )}

        {NAV_TRAILING.map((link) => (
          <NavLink key={link.to} to={link.to} className={cn('sf-navlink', link.flash && 'sf-navlink--flash')}>
            {link.flash && <Zap className="size-3.5" aria-hidden="true" />}
            {link.label}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}