import { PurchaseActions, StickyBuyBar, VariantPicker } from '@/components/pdp/BuyControls';
import Gallery from '@/components/pdp/Gallery';
import { FlashBanner, Headline, PriceBlock, ShortText, StockPill, discountBadge } from '@/components/pdp/ProductInfo';
import ProductExtras from '@/components/pdp/ProductExtras';
import ProductSections from '@/components/pdp/ProductSections';
import RelatedProducts from '@/components/pdp/RelatedProducts';
import Breadcrumbs from '@/components/ui/Breadcrumbs';

/** Glass skin: thumbnails in a column, details inside one frosted panel, pill tabs, chip-style extras. */
export default function GlassLayout({ ctx }) {
  const { product, selection, section, setSection, crumbs } = ctx;

  return (
    <div className="pdp pdp--glass">
      <div className="sf-container pt-5 sm:pt-7">
        <Breadcrumbs items={crumbs} />

        <div className="pdp-grid">
          <div className="pdp-sticky sf-panel pdp-surface">
            <Gallery
              images={product.images}
              name={product.name}
              index={selection.imageIndex}
              onIndexChange={selection.setImageIndex}
              badge={discountBadge(product)}
              thumbs="side"
            />
          </div>

          <div className="pdp-info sf-panel pdp-surface">
            <Headline ctx={ctx} />
            <div className="pdp-pricerow pdp-tint">
              <PriceBlock ctx={ctx} />
              <StockPill ctx={ctx} />
            </div>
            <FlashBanner product={product} />
            <ShortText product={product} />

            <div id="pdp-options" className="pdp-options">
              <VariantPicker ctx={ctx} />
            </div>
            <PurchaseActions ctx={ctx} />
            <ProductExtras ctx={ctx} variant="chips" />
          </div>
        </div>

        <ProductSections
          product={product}
          mode="pills"
          value={section}
          onChange={setSection}
          className="pdp-details sf-panel pdp-surface"
        />
      </div>

      <RelatedProducts product={product} />
      <StickyBuyBar ctx={ctx} />
    </div>
  );
}
