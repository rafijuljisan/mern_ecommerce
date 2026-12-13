import { Link } from 'react-router-dom';
import useSettings from '@/hooks/useSettings';
import { assetUrl } from '@/lib/assets';
import { cn } from '@/lib/utils';

/** Store logo (image + optional name beside it) or a typographic wordmark when no logo is uploaded. */
export default function Logo({ where = 'header', className }) {
  const { settings } = useSettings();
  const { store, brandName, chrome } = settings;
  const logo = assetUrl(store.logo, 'md');

  const footer = where === 'footer';
  const nameDesktop = footer ? brandName.showFooter : brandName.showDesktop;
  const nameMobile = footer ? brandName.showFooter : brandName.showMobile;

  return (
    <Link to="/" aria-label={`${store.name} – home`} className={cn('inline-flex min-w-0 items-center gap-2.5', className)}>
      {logo ? (
        <>
          <img
            src={logo}
            alt={store.name}
            className="h-8 w-auto max-w-[9rem] shrink-0 object-contain sm:h-10 sm:max-w-[12rem]"
          />
          {nameDesktop && (
            <span className="hidden truncate font-display font-bold md:inline" style={{ fontSize: brandName.sizeDesktop }}>
              {store.name}
            </span>
          )}
          {nameMobile && (
            <span className="truncate font-display font-bold md:hidden" style={{ fontSize: brandName.sizeMobile }}>
              {store.name}
            </span>
          )}
        </>
      ) : (
        <span className="flex min-w-0 flex-col leading-none">
          <span className="truncate font-display text-xl font-extrabold tracking-tight sm:text-2xl">{store.name}</span>
          {chrome.logoSubtitle && (
            <small className="mt-1 truncate text-[10px] font-semibold uppercase tracking-[0.18em] opacity-70">
              {chrome.logoSubtitle}
            </small>
          )}
        </span>
      )}
    </Link>
  );
}