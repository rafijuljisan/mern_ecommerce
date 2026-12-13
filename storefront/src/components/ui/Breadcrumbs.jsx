import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

/** items: [{ label, to? }]. The last item is the current page. */
export default function Breadcrumbs({ items }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4">
      <ol className="flex flex-wrap items-center gap-1.5 text-[13px] text-ink-faint">
        {items.map((item, index) => {
          const last = index === items.length - 1;
          return (
            <Fragment key={`${item.label}-${index}`}>
              <li>
                {last || !item.to ? (
                  <span className="font-semibold text-ink-soft" aria-current={last ? 'page' : undefined}>
                    {item.label}
                  </span>
                ) : (
                  <Link to={item.to} className="transition-colors hover:text-ink">
                    {item.label}
                  </Link>
                )}
              </li>
              {!last && <ChevronRight className="size-3.5" aria-hidden="true" />}
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}