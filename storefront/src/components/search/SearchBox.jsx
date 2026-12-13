import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Clock, LayoutGrid, Search, TrendingUp, X } from 'lucide-react';
import { fetchProducts } from '@/api/catalog';
import useCategories from '@/hooks/useCategories';
import useDebouncedValue from '@/hooks/useDebouncedValue';
import useMoney from '@/hooks/useMoney';
import { cn } from '@/lib/utils';
import { logSearch, popularSearches, recentSearches } from '@/lib/visitorTracker';

const shopUrl = (term) => `/shop?q=${encodeURIComponent(term)}`;

function Group({ icon: Icon, label, children }) {
  return (
    <div className="px-2 py-2">
      <p className="sf-eyebrow flex items-center gap-1.5 px-2 pb-1.5">
        <Icon className="size-3" aria-hidden="true" />
        {label}
      </p>
      {children}
    </div>
  );
}

/**
 * Live search with keyboard navigation (arrows, Enter, Esc, and "/" to focus).
 * Empty: recent + trending searches. Typing: matching categories and products. Enter: the shop page with ?q=.
 * variant "inline" opens a dropdown under the field; "sheet" is the full-screen mobile version.
 */
export default function SearchBox({ variant = 'inline', autoFocus = false, onDone }) {
  const id = useId();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const money = useMoney();
  const { flat: categories } = useCategories();

  const rootRef = useRef(null);
  const inputRef = useRef(null);
  const sheet = variant === 'sheet';

  const [value, setValue] = useState('');
  const [open, setOpen] = useState(sheet);
  const [active, setActive] = useState(-1);

  const term = value.trim();
  const debounced = useDebouncedValue(term, 250);
  const live = debounced.length >= 2;

  const products = useQuery({
    queryKey: ['search', 'products', debounced.toLowerCase()],
    queryFn: () => fetchProducts({ search: debounced, limit: 5 }),
    enabled: live,
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  });
  const popular = useQuery({
    queryKey: ['search', 'popular'],
    queryFn: async () => (await popularSearches()) ?? [],
    staleTime: 5 * 60_000,
    retry: false,
  });
  const recent = useQuery({
    queryKey: ['search', 'recent'],
    queryFn: async () => (await recentSearches()) ?? [],
    staleTime: 0,
    retry: false,
    enabled: open,
  });

  /* One flat list drives both the rendering and the keyboard navigation. */
  const items = useMemo(() => {
    if (live) {
      const needle = debounced.toLowerCase();
      const matches = categories
        .filter((category) => category.name.toLowerCase().includes(needle))
        .slice(0, 3)
        .map((category) => ({ key: `c-${category.id}`, kind: 'category', label: category.name, href: `/category/${category.slug}` }));
      const found = (products.data?.items ?? []).map((product) => ({
        key: `p-${product.id}`,
        kind: 'product',
        product,
        href: `/shop/${product.slug}`,
      }));
      return [...matches, ...found, { key: 'all', kind: 'all', label: term, href: shopUrl(term) }];
    }

    const latest = (recent.data ?? []).slice(0, 5).map((label) => ({ key: `r-${label}`, kind: 'recent', label }));
    const seen = new Set(latest.map((item) => item.label.toLowerCase()));
    const trending = (popular.data ?? [])
      .filter((label) => !seen.has(label.toLowerCase()))
      .slice(0, 6)
      .map((label) => ({ key: `t-${label}`, kind: 'popular', label }));
    return [...latest, ...trending];
  }, [live, debounced, term, categories, products.data, recent.data, popular.data]);

  const close = () => {
    setOpen(false);
    setActive(-1);
    inputRef.current?.blur();
    onDone?.();
  };

  const submit = async (raw) => {
    const text = raw.trim();
    if (!text) return;

    close();
    navigate(shopUrl(text));

    try {
      const total = await queryClient.fetchQuery({
        queryKey: ['search', 'count', text.toLowerCase()],
        queryFn: async () => (await fetchProducts({ search: text, limit: 1 })).meta.total ?? 0,
        staleTime: 60_000,
      });
      logSearch(text, total);
    } catch {
      /* search history is best effort */
    }
  };

  const activate = (item) => {
    if (item.kind === 'recent' || item.kind === 'popular') {
      setValue(item.label);
      submit(item.label);
      return;
    }
    close();
    navigate(item.href);
  };

  const onKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
      setActive((index) => (items.length ? (index + 1) % items.length : -1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((index) => (items.length ? (index <= 0 ? items.length - 1 : index - 1) : -1));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (items[active]) activate(items[active]);
      else submit(value);
    } else if (event.key === 'Escape') {
      if (open && !sheet) {
        setOpen(false);
        setActive(-1);
      } else if (value) {
        setValue('');
      }
    }
  };

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);

  // Click outside closes the dropdown (the sheet is closed by its own Cancel button).
  useEffect(() => {
    if (!open || sheet) return undefined;

    const onPointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open, sheet]);

  // "/" jumps to the search field, like every good store.
  useEffect(() => {
    if (sheet) return undefined;

    const onKey = (event) => {
      const target = event.target;
      const typing = target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
      if (event.key === '/' && !typing && !event.metaKey && !event.ctrlKey) {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sheet]);

  const optionProps = (item) => {
    const index = items.indexOf(item);
    return {
      id: `${id}-opt-${index}`,
      role: 'option',
      'aria-selected': active === index,
      onMouseEnter: () => setActive(index),
      onClick: () => activate(item),
    };
  };

  const rowClass = (item) =>
    cn(
      'flex w-full items-center gap-3 rounded-control px-2 py-2 text-left transition-colors',
      items.indexOf(item) === active ? 'bg-sunken' : 'hover:bg-sunken'
    );

  const chipClass = (item) =>
    cn(
      'inline-flex h-8 items-center rounded-pill border px-3 text-xs font-semibold transition-colors',
      items.indexOf(item) === active ? 'border-accent bg-accent-50 text-accent-ink' : 'border-line-strong text-ink-soft hover:text-ink'
    );

  const byKind = (...kinds) => items.filter((item) => kinds.includes(item.kind));
  const loadingProducts = live && products.isFetching && !products.data;
  const noProducts = live && !products.isFetching && (products.data?.items.length ?? 0) === 0;

  return (
    <div ref={rootRef} className="relative w-full">
      <label htmlFor={`${id}-input`} className="sr-only">
        Search products
      </label>

      <div className={cn('sf-search__field', sheet && 'sf-search__field--lg')}>
        <Search className="size-[18px] shrink-0 opacity-70" aria-hidden="true" />
        <input
          ref={inputRef}
          id={`${id}-input`}
          type="text"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          spellCheck="false"
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${id}-opt-${active}` : undefined}
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setActive(-1);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder="Search products, categories…"
          className="sf-search__input"
        />
        {value ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setValue('');
              inputRef.current?.focus();
            }}
            className="inline-flex size-6 shrink-0 items-center justify-center rounded-full opacity-70 transition hover:opacity-100"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        ) : (
          !sheet && (
            <kbd className="sf-kbd hidden lg:inline-flex" aria-hidden="true">
              /
            </kbd>
          )
        )}
      </div>

      {open && (
        <div
          id={`${id}-list`}
          role="listbox"
          aria-label="Search suggestions"
          className={cn(
            'sf-pop sf-pop-in overflow-hidden',
            sheet ? 'mt-3 max-h-[calc(100dvh-8rem)] overflow-y-auto' : 'absolute inset-x-0 top-full z-50 mt-2 max-h-[min(70vh,32rem)] overflow-y-auto'
          )}
        >
          {!live && items.length === 0 && (
            <p className="px-4 py-6 text-center text-sm text-ink-soft">Start typing to search the store.</p>
          )}

          {!live && byKind('recent').length > 0 && (
            <Group icon={Clock} label="Recent">
              <div className="flex flex-wrap gap-1.5 px-2">
                {byKind('recent').map((item) => (
                  <button key={item.key} type="button" className={chipClass(item)} {...optionProps(item)}>
                    {item.label}
                  </button>
                ))}
              </div>
            </Group>
          )}

          {!live && byKind('popular').length > 0 && (
            <Group icon={TrendingUp} label="Trending">
              <div className="flex flex-wrap gap-1.5 px-2">
                {byKind('popular').map((item) => (
                  <button key={item.key} type="button" className={chipClass(item)} {...optionProps(item)}>
                    {item.label}
                  </button>
                ))}
              </div>
            </Group>
          )}

          {live && byKind('category').length > 0 && (
            <Group icon={LayoutGrid} label="Categories">
              {byKind('category').map((item) => (
                <button key={item.key} type="button" className={rowClass(item)} {...optionProps(item)}>
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-control bg-accent-100 text-accent-ink">
                    <LayoutGrid className="size-4" aria-hidden="true" />
                  </span>
                  <span className="truncate text-sm font-semibold">{item.label}</span>
                </button>
              ))}
            </Group>
          )}

          {live && (
            <Group icon={Search} label="Products">
              {loadingProducts &&
                [0, 1, 2].map((row) => (
                  <div key={row} className="flex items-center gap-3 px-2 py-2" aria-hidden="true">
                    <span className="size-11 animate-pulse rounded-control bg-sunken" />
                    <span className="flex-1 space-y-1.5">
                      <span className="block h-3 w-3/4 animate-pulse rounded bg-sunken" />
                      <span className="block h-3 w-1/4 animate-pulse rounded bg-sunken" />
                    </span>
                  </div>
                ))}

              {noProducts && (
                <p className="px-2 py-3 text-sm text-ink-soft">
                  No products found for “{debounced}”. Try a different keyword.
                </p>
              )}

              {byKind('product').map((item) => {
                const { product } = item;
                const src = product.image?.thumb ?? null;
                const onSale = Boolean(product.comparePrice);

                return (
                  <button key={item.key} type="button" className={rowClass(item)} {...optionProps(item)}>
                    <span className="size-11 shrink-0 overflow-hidden rounded-control bg-sunken">
                      {src && <img src={src} alt="" loading="lazy" className="size-full object-cover" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{product.name}</span>
                      <span className="flex items-baseline gap-2 text-sm">
                        <span className="font-bold text-accent-ink">{money(product.price)}</span>
                        {onSale && <span className="text-xs text-ink-faint line-through">{money(product.comparePrice)}</span>}
                      </span>
                    </span>
                  </button>
                );
              })}
            </Group>
          )}

          {live && byKind('all').map((item) => (
            <button
              key={item.key}
              type="button"
              className={cn(
                'flex w-full items-center justify-between gap-3 border-t border-line px-4 py-3 text-left text-sm font-semibold transition-colors',
                items.indexOf(item) === active ? 'bg-sunken text-accent-ink' : 'text-ink hover:bg-sunken'
              )}
              {...optionProps(item)}
            >
              <span className="truncate">See all results for “{item.label}”</span>
              <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}