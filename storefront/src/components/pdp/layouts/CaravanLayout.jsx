import { PurchaseActions, StickyBuyBar, VariantPicker } from '@/components/pdp/BuyControls';
import Gallery from '@/components/pdp/Gallery';
import { FlashBanner, Headline, PriceBlock, ShortText, StockPill, discountBadge } from '@/components/pdp/ProductInfo';
import ProductExtras from '@/components/pdp/ProductExtras';
import ProductSections from '@/components/pdp/ProductSections';
import RelatedProducts from '@/components/pdp/RelatedProducts';
import Breadcrumbs from '@/components/ui/Breadcrumbs';

/** Caravan skin: accent price card, options and buy buttons in cards, extras as cards, accordion sections. */
export default function CaravanLayout({ ctx }) {
  const { product, selection, section, setSection, crumbs } = ctx;

  return (
    <div className="pdp pdp--caravan">
      <div className="sf-container pt-5 sm:pt-7">
        <Breadcrumbs items={crumbs} />

        <div className="pdp-grid">
          <Gallery
            images={product.images}
            name={product.name}
            index={selection.imageIndex}
            onIndexChange={selection.setImageIndex}
            badge={discountBadge(product)}
            thumbs="bottom"
            className="pdp-sticky"
          />

          <div className="pdp-info">
            <Headline ctx={ctx} />

            <div className="pdp-pricecard">
              <div className="pdp-pricerow">
                <PriceBlock ctx={ctx} />
                <StockPill ctx={ctx} />
              </div>
              <FlashBanner product={product} />
            </div>

            <ShortText product={product} />

            <div className="pdp-buycard">
              <div id="pdp-options" className="pdp-options">
                <VariantPicker ctx={ctx} />
              </div>
              <PurchaseActions ctx={ctx} />
            </div>

            <ProductExtras ctx={ctx} variant="cards" />
          </div>
        </div>

        <ProductSections product={product} mode="accordion" value={section} onChange={setSection} className="pdp-details" />
      </div>

      <RelatedProducts product={product} />
      <StickyBuyBar ctx={ctx} />
    </div>
  );
}
