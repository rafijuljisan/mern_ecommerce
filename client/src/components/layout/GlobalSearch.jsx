import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { CornerDownLeft, Loader2, Package, Search, ShoppingCart, Tags, Ticket, UserCog, Users, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { fetchGlobalSearch, MIN_SEARCH_LENGTH } from '@/api/search';
import Avatar from '@/components/ui/Avatar';
import StatusPill from '@/components/ui/StatusPill';
import { STATUS_BY_KEY } from '@/config/orders';
import { formatMoney, titleCase } from '@/lib/format';
import { assetUrl } from '@/lib/assets';
import { cn } from '@/lib/utils';

const DEBOUNCE_MS = 250;
const isMac = typeof navigator !== 'undefined' && /mac/i.test(navigator.platform || '');

const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50';

/* ------------------------------------------------------------------ result rows ------------------------------------------------------------------ */

function IconTile({ icon: Icon, className }) {
  return (
    <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-md', className)} aria-hidden="true">
      <Icon className="size-4" />
    </span>
  );
}

function ProductThumb({ file, name }) {
  const [failed, setFailed] = useState(false);
  const url = file && !failed ? assetUrl(file, 'thumb') : null;

  if (!url) return <IconTile icon={Package} className="bg-slate-100 text-slate-400" />;
  return (
    <img
      src={url}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
      className="size-8 shrink-0 rounded-md border border-slate-100 object-cover"
      title={name}
    />
  );
}

const Muted = ({ children }) => <span className="font-medium text-slate-400">{children}</span>;

const join = (parts) => parts.filter(Boolean).join(' · ');

/** Each builder turns one API row into what the dropdown needs: where to go and how to draw it. */
const GROUPS = [
  {
    key: 'orders',
    label: 'Orders',
    viewAll: '/orders',
    build: (o) => ({
      to: `/orders/${o.id}`,
      leading: <IconTile icon={ShoppingCart} className="bg-indigo-50 text-indigo-500" />,
      title: <span className="text-indigo-600">{o.orderNumber}</span>,
      subtitle: join([o.customerName, o.consignmentId && `CN: ${o.consignmentId}`]),
      trailing: (
        <div className="flex flex-col items-end gap-0.5">
          <span className="text-sm font-semibold text-slate-900">{formatMoney(o.total)}</span>
          <StatusPill
            label={STATUS_BY_KEY[o.status]?.label ?? titleCase(o.status)}
            color={STATUS_BY_KEY[o.status]?.color ?? 'gray'}
          />
        </div>
      ),
    }),
  },
  {
    key: 'products',
    label: 'Products',
    viewAll: '/products',
    build: (p) => ({
      to: `/products/${p.id}/edit`,
      leading: <ProductThumb file={p.image} name={p.name} />,
      title: p.name,
      subtitle: (
        <>
          {p.category ?? '—'}
          {p.status === 'draft' && <> · <Muted>Draft</Muted></>}
          {p.status === 'archived' && <> · <Muted>Archived</Muted></>}
          {!p.isActive && <> · <span className="font-medium text-amber-600">Inactive</span></>}
          {p.outOfStock && <> · <span className="font-medium text-rose-600">Out of stock</span></>}
        </>
      ),
      trailing: (
        <div className="flex flex-col items-end">
          <span className="text-sm font-semibold text-slate-900">{formatMoney(p.price)}</span>
          {p.comparePrice != null && (
            <span className="text-[11px] text-slate-400 line-through">{formatMoney(p.comparePrice)}</span>
          )}
        </div>
      ),
    }),
  },
  {
    key: 'customers',
    label: 'Customers',
    viewAll: '/customers',
    build: (c) => ({
      to: `/customers/${c.id}`,
      leading: <Avatar name={c.name} src={c.avatar} size="md" />,
      title: c.name,
      subtitle: join([c.email ?? (c.isGuest ? 'Guest' : null), c.phone]),
      trailing: c.orders > 0 ? <span className="text-xs font-semibold text-slate-400">{c.orders} orders</span> : null,
    }),
  },
  {
    key: 'categories',
    label: 'Categories',
    viewAll: '/categories',
    build: (c) => ({
      to: `/categories?search=${encodeURIComponent(c.name)}`,
      leading: <IconTile icon={Tags} className="bg-emerald-50 text-emerald-500" />,
      title: c.name,
      subtitle: join([`/${c.slug}`, c.isActive === false && 'Inactive']),
      trailing: null,
    }),
  },
  {
    key: 'coupons',
    label: 'Coupons',
    viewAll: '/coupons',
    build: (c) => ({
      to: `/coupons?search=${encodeURIComponent(c.code)}`,
      leading: <IconTile icon={Ticket} className="bg-amber-50 text-amber-500" />,
      title: <span className="font-mono">{c.code}</span>,
      subtitle: c.isActive === false ? 'Inactive' : 'Active',
      trailing: (
        <span className="text-sm font-semibold text-slate-900">
          {c.type === 'percent' ? `${c.value}%` : formatMoney(c.value)}
        </span>
      ),
    }),
  },
  {
    key: 'staff',
    label: 'Staff',
    viewAll: '/staff',
    build: (s) => ({
      to: `/staff?search=${encodeURIComponent(s.email)}`,
      leading: <Avatar name={s.name} src={s.avatar} size="md" />,
      title: s.name,
      subtitle: join([s.email, s.role]),
      trailing: null,
    }),
  },
];

/* ------------------------------------------------------------------ component ------------------------------------------------------------------ */

export default function GlobalSearch() {
  const navigate = useNavigate();
  const listId = useId();

  const wrapperRef = useRef(null);
  const inputRef = useRef(null);
  const panelRef = useRef(null);

  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false); // mobile: full-width bar
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [highlighted, setHighlighted] = useState(0);

  const trimmed = query.trim();
  const active = trimmed.length >= MIN_SEARCH_LENGTH;

  /* debounce */
  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(trimmed), DEBOUNCE_MS);
    return () => window.clearTimeout(id);
  }, [trimmed]);

  /* fetch (the previous request is cancelled, so a slow old response can never overwrite a new one) */
  useEffect(() => {
    if (debounced.length < MIN_SEARCH_LENGTH) {
      setData(null);
      setLoading(false);
      setError(false);
      return undefined;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(false);

    fetchGlobalSearch(debounced, controller.signal)
      .then((result) => {
        setData(result);
        setHighlighted(0);
        setLoading(false);
      })
      .catch((err) => {
        if (controller.signal.aborted || err?.code === 'ERR_CANCELED') return;
        setError(true);
        setLoading(false);
      });

    return () => controller.abort();
  }, [debounced]);

  /* groups with rows (only sections the API returned and that have matches) */
  const groups = useMemo(() => {
    if (!data?.results) return [];
    return GROUPS.map((group) => ({
      ...group,
      rows: (data.results[group.key] ?? []).map((row) => ({ id: row.id, ...group.build(row) })),
    })).filter((group) => group.rows.length > 0);
  }, [data]);

  const flat = useMemo(() => groups.flatMap((group) => group.rows), [groups]);

  /* a fresh result for the current text? (avoids flashing "no results" while the debounce is pending) */
  const settled = !loading && data?.query === trimmed;
  const showPanel = open && active;

  const close = useCallback(() => {
    setOpen(false);
    setExpanded(false);
  }, []);

  const reset = useCallback(() => {
    setQuery('');
    setDebounced('');
    setData(null);
    setError(false);
    setHighlighted(0);
    close();
  }, [close]);

  const go = useCallback(
    (to) => {
      navigate(to);
      reset();
      inputRef.current?.blur();
    },
    [navigate, reset]
  );

  /* Ctrl/Cmd+K or "/" focuses the search from anywhere */
  useEffect(() => {
    const onKeyDown = (event) => {
      const target = event.target;
      const typing =
        target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

      const isShortcut = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k';
      const isSlash = event.key === '/' && !typing && !event.metaKey && !event.ctrlKey && !event.altKey;

      if (!isShortcut && !isSlash) return;
      event.preventDefault();
      setExpanded(true);
      setOpen(true);
      // The input may be hidden until `expanded` renders, so focus on the next frame.
      window.requestAnimationFrame(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      });
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  /* click outside closes */
  useEffect(() => {
    if (!open && !expanded) return undefined;

    const onPointerDown = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) close();
    };

    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [open, expanded, close]);

  /* keep the highlighted row visible while arrowing through a long list */
  useEffect(() => {
    if (!showPanel) return;
    panelRef.current?.querySelector(`[data-index="${highlighted}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [highlighted, showPanel]);

  const onInputKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      if (showPanel) close();
      else reset();
      inputRef.current?.blur();
      return;
    }

    if (!showPanel || flat.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlighted((index) => (index + 1) % flat.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlighted((index) => (index - 1 + flat.length) % flat.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const target = flat[highlighted];
      if (target) go(target.to);
    }
  };

  let rowIndex = -1;
  const activeId = flat[highlighted] ? `${listId}-opt-${highlighted}` : undefined;

  return (
    <div
      ref={wrapperRef}
      className={cn(expanded ? 'fixed inset-x-0 top-0 z-50 flex h-16 items-center bg-white px-4 shadow-sm md:static md:z-auto md:h-auto md:bg-transparent md:p-0 md:shadow-none' : 'relative')}
    >
      {/* Mobile trigger */}
      {!expanded && (
        <button
          type="button"
          aria-label="Search"
          onClick={() => {
            setExpanded(true);
            window.requestAnimationFrame(() => inputRef.current?.focus());
          }}
          className={cn(
            'rounded-lg p-2 text-slate-500 transition-colors hover:bg-primary-50 hover:text-primary-700 md:hidden',
            focusRing
          )}
        >
          <Search className="size-5" />
        </button>
      )}

      <div className={cn('relative w-full md:w-60 lg:w-72', expanded ? 'block' : 'hidden md:block')}>
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />

        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={showPanel}
          aria-controls={listId}
          aria-activedescendant={showPanel ? activeId : undefined}
          aria-autocomplete="list"
          autoComplete="off"
          spellCheck={false}
          value={query}
          maxLength={100}
          placeholder="Search orders, products, customers…"
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onInputKeyDown}
          className={cn(
            'h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-16 text-sm text-slate-800 placeholder:text-slate-400',
            'transition-colors hover:border-slate-300 focus:border-primary-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/30'
          )}
        />

        <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1.5">
          {loading && <Loader2 className="size-3.5 animate-spin text-slate-400 motion-reduce:animate-none" aria-hidden="true" />}

          {query ? (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                reset();
                inputRef.current?.focus();
              }}
              className={cn('rounded p-1 text-slate-400 transition-colors hover:text-slate-600', focusRing)}
            >
              <X className="size-3.5" />
            </button>
          ) : (
            <kbd className="pointer-events-none hidden rounded border border-slate-200 bg-white px-1.5 py-0.5 font-sans text-[10px] font-medium text-slate-400 lg:inline">
              {isMac ? '⌘K' : 'Ctrl K'}
            </kbd>
          )}
        </div>

        {/* Dropdown */}
        {showPanel && (
          <div
            className="absolute inset-x-0 top-full z-50 mt-1.5 origin-top overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg shadow-slate-900/10 animate-in fade-in zoom-in-95 duration-100 md:left-auto md:right-0 md:w-[26rem] motion-reduce:animate-none"
          >
            <div ref={panelRef} id={listId} role="listbox" aria-label="Search results" className="max-h-[70vh] overflow-y-auto overscroll-contain">
              {error ? (
                <p className="px-4 py-8 text-center text-sm text-rose-600">Search failed. Check your connection and try again.</p>
              ) : !settled && flat.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-slate-400">Searching…</p>
              ) : flat.length === 0 ? (
                <div className="px-4 py-8 text-center">
                  <Search className="mx-auto mb-2 size-8 text-slate-200" aria-hidden="true" />
                  <p className="text-sm font-medium text-slate-500">
                    No results for <span className="text-slate-800">“{trimmed}”</span>
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">Try an order number, phone, name or SKU.</p>
                </div>
              ) : (
                groups.map((group, groupIndex) => (
                  <section key={group.key} aria-label={group.label} className={cn(groupIndex > 0 && 'border-t border-slate-100')}>
                    <div className="flex items-center justify-between px-3 pb-1 pt-2.5">
                      <h3 className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{group.label}</h3>
                      <button
                        type="button"
                        onClick={() => go(`${group.viewAll}?search=${encodeURIComponent(trimmed)}`)}
                        className={cn('rounded text-[11px] font-semibold text-primary-600 hover:text-primary-800', focusRing)}
                      >
                        View all →
                      </button>
                    </div>

                    <ul>
                      {group.rows.map((row) => {
                        rowIndex += 1;
                        const index = rowIndex;
                        const isActive = index === highlighted;

                        return (
                          <li
                            key={`${group.key}-${row.id}`}
                            id={`${listId}-opt-${index}`}
                            role="option"
                            aria-selected={isActive}
                            data-index={index}
                          >
                            <button
                              type="button"
                              onMouseMove={() => !isActive && setHighlighted(index)}
                              onClick={() => go(row.to)}
                              className={cn(
                                'flex w-full items-center gap-3 px-3 py-2 text-left transition-colors',
                                isActive ? 'bg-primary-50' : 'hover:bg-slate-50'
                              )}
                            >
                              {row.leading}
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-semibold text-slate-800">{row.title}</span>
                                {row.subtitle ? (
                                  <span className="block truncate text-xs text-slate-500">{row.subtitle}</span>
                                ) : null}
                              </span>
                              {row.trailing ? <span className="shrink-0">{row.trailing}</span> : null}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))
              )}
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/80 px-3 py-1.5 text-[10px] text-slate-400">
              <span>↑↓ navigate</span>
              <span className="inline-flex items-center gap-1">
                <CornerDownLeft className="size-3" aria-hidden="true" /> open · Esc close
              </span>
            </div>
          </div>
        )}
      </div>

      {expanded && (
        <button
          type="button"
          onClick={reset}
          className={cn('ml-2 rounded-lg px-2 py-1.5 text-sm font-medium text-slate-500 hover:text-slate-800 md:hidden', focusRing)}
        >
          Cancel
        </button>
      )}
    </div>
  );
}