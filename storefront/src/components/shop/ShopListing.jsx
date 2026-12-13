import { useRef, useState } from 'react';
import { RefreshCw, SearchX, SlidersHorizontal } from 'lucide-react';
import ActiveFilters from '@/components/shop/ActiveFilters';
import CategoryChips from '@/components/shop/CategoryChips';
import FilterDrawer from '@/components/shop/FilterDrawer';
import FilterPanel from '@/components/shop/FilterPanel';
import ProductGrid from '@/components/product/ProductGrid';
import Breadcrumbs from '@/components/ui/Breadcrumbs';
import EmptyState from '@/components/ui/EmptyState';
import Pagination from '@/components/ui/Pagination';
import useProducts from '@/hooks/useProducts';
import useShopFilters, { SORT_OPTIONS } from '@/hooks/useShopFilters';
import { cn } from '@/lib/utils';

/**
 * One listing for the shop, category and flash-sale pages.
 *   fixedParams   always sent to the API (category slug, flash: true …)
 *   withFilters   sidebar + mobile drawer; off = sorting and paging only
 */
export default function ShopListing({
  title,
  eyebrow,
  intro,
  crumbs,
  chips = [],
  fixedParams = {},
  sortOptions = SORT_OPTIONS,
  defaultSort = 'featured',
  pageSize = 12,
  withFilters = true,
  headerExtra = null,
}) {
  const { filters, update, clear, activeCount, apiParams } = useShopFilters({ sortOptions, defaultSort });
  const { data, isLoading, isFetching, isError, refetch } = useProducts({ ...apiParams, ...fixedParams, limit: pageSize });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const gridRef = useRef(null);

  const products = data?.items ?? [];
  const total = data?.meta?.total ?? 0;
  const totalPages = data?.meta?.totalPages ?? 1;
  const refreshing = isFetching && !isLoading;
  const filtered = activeCount > 0 || Boolean(filters.q);

  const changePage = (page) => {
    update({ page });
    gridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const panel = <FilterPanel filters={filters} onChange={update} onClear={clear} activeCount={activeCount} />;

  return (
    <div className="sf-container pb-6 pt-5 sm:pt-8">
      <Breadcrumbs items={crumbs} />

      <header className="mb-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-3 sm:mb-8">
        <div className="min-w-0 max-w-2xl">
          {eyebrow && <p className="sf-eyebrow mb-1.5">{eyebrow}</p>}
          <h1 className="text-3xl sm:text-4xl">{filters.q ? `Results for “${filters.q}”` : title}</h1>
          {intro && !filters.q && <p className="mt-2 text-ink-soft">{intro}</p>}
        </div>
        {headerExtra}
      </header>

      <CategoryChips items={chips} />

      <div className={cn('grid gap-8', withFilters && 'lg:grid-cols-[16rem_minmax(0,1fr)] xl:grid-cols-[17rem_minmax(0,1fr)]')}>
        {withFilters && (
          <aside className="hidden lg:block" aria-label="Filters">
            <div className="sf-panel sticky top-36 max-h-[calc(100dvh-10rem)] overflow-y-auto p-5">{panel}</div>
          </aside>
        )}

        <div ref={gridRef} className="min-w-0 scroll-mt-32">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {withFilters && (
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  className="relative inline-flex h-10 items-center gap-2 rounded-control border border-line-strong bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:border-accent lg:hidden"
                >
                  <SlidersHorizontal className="size-4" aria-hidden="true" />
                  Filters
                  {activeCount > 0 && (
                    <span className="inline-flex size-5 items-center justify-center rounded-full bg-accent text-[11px] font-bold text-on-accent">
                      {activeCount}
                    </span>
                  )}
                </button>
              )}
              <p className="text-sm text-ink-soft" aria-live="polite">
                {isLoading ? 'Loading…' : `${total} ${total === 1 ? 'product' : 'products'}`}
              </p>
            </div>

            <label className="flex items-center gap-2 text-sm">
              <span className="hidden text-ink-faint sm:inline">Sort by</span>
              <select
                value={filters.sort}
                onChange={(event) => update({ sort: event.target.value })}
                className="h-10 cursor-pointer rounded-control border border-line-strong bg-surface px-3 text-sm font-semibold text-ink focus:border-accent focus:outline-none"
              >
                {sortOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {withFilters && <ActiveFilters filters={filters} onChange={update} onClear={clear} />}

          {isError ? (
            <EmptyState title="Could not load products" text="Please check your connection and try again.">
              <button type="button" onClick={() => refetch()} className="sf-btn sf-btn--primary">
                <RefreshCw className="size-4" aria-hidden="true" />
                Try again
              </button>
            </EmptyState>
          ) : !isLoading && products.length === 0 && filters.page > 1 ? (
            <EmptyState icon={SearchX} title="This page is empty" text="There are fewer pages than that.">
              <button type="button" onClick={() => changePage(1)} className="sf-btn sf-btn--primary">
                Back to page 1
              </button>
            </EmptyState>
          ) : !isLoading && products.length === 0 ? (
            <EmptyState
              icon={SearchX}
              title="No products found"
              text={filtered ? 'Nothing matches these filters. Try removing some of them.' : 'There are no products here yet. Please check back soon.'}
            >
              {filtered && (
                <button type="button" onClick={() => clear()} className="sf-btn sf-btn--primary">
                  Clear filters
                </button>
              )}
            </EmptyState>
          ) : (
            <div className={cn('transition-opacity duration-200', refreshing && 'pointer-events-none opacity-60')}>
              <ProductGrid products={products} loading={isLoading} skeletons={Math.min(pageSize, 8)} columns={withFilters ? 'shop' : 'wide'} />
              <Pagination page={filters.page} totalPages={totalPages} onChange={changePage} />
            </div>
          )}
        </div>
      </div>

      {withFilters && (
        <FilterDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} total={isLoading ? undefined : total}>
          {panel}
        </FilterDrawer>
      )}
    </div>
  );
}