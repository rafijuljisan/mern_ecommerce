import { useMemo } from 'react';
import { Phone } from 'lucide-react';
import Marquee from '@/components/layout/Marquee';
import useMoney from '@/hooks/useMoney';
import useSettings from '@/hooks/useSettings';

/** Slim offer / hotline strip plus the optional scrolling ticker, both driven by store settings. */
export default function Announcement() {
  const { settings } = useSettings();
  const money = useMoney();
  const { chrome, store, shipping, scroller } = settings;

  const offer = chrome.topbarText || (shipping.freeAbove > 0 ? `Free delivery on orders over ${money(shipping.freeAbove)}` : '');
  const messages = useMemo(
    () => scroller.text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean),
    [scroller.text]
  );

  return (
    <>
      {(offer || store.phone) && (
        <div className="sf-topbar">
          <div className="sf-container flex h-8 items-center justify-between gap-4">
            <span className="truncate">{offer}</span>
            {store.phone && (
              <a href={`tel:${store.phone}`} className="hidden shrink-0 items-center gap-1.5 hover:underline sm:inline-flex">
                <Phone className="size-3" aria-hidden="true" />
                <span>
                  Hotline: <b className="font-semibold">{store.phone}</b>
                  {chrome.hotlineHours && <span className="opacity-75"> ({chrome.hotlineHours})</span>}
                </span>
              </a>
            )}
          </div>
        </div>
      )}
      {scroller.enabled && scroller.showTop && messages.length > 0 && <Marquee messages={messages} />}
    </>
  );
}