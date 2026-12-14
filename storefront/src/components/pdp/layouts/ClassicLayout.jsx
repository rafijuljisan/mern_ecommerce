import { VariantPicker } from '@/components/pdp/BuyControls';
import { ActionGrid, ContactGrid, QtyField, ShareRow, TagList, TrustBadges } from '@/components/pdp/ClassicParts';
import Gallery from '@/components/pdp/Gallery';
import { FlashBanner, Headline, ImageBadges, PriceBlock, ShortText } from '@/components/pdp/ProductInfo';
import ProductSections, { FaqCard } from '@/components/pdp/ProductSections';
import RelatedProducts from '@/components/pdp/RelatedProducts';
import Breadcrumbs from '@/components/ui/Breadcrumbs';

/**
 * Classic skin: the original Laravel product page. One card: thumbnail rail + image on the left,
 * details on the right (orange Buy now, WhatsApp and Call buttons, share, trust badges), then a tabs card,
 * a separate FAQ card and related products.
 */
export default function ClassicLayout({ ctx }) {
  const { product, selection, section, setSection, crumbs } = ctx;

  return (
    <div className="pdp pdp--classic">
      <div className="pdp-wrap">
        <Breadcrumbs items={crumbs} />

        <div className="pdp-card">
          <div className="pdp-card__media">
            <Gallery
              images={product.images}
              name={product.name}
              index={selection.imageIndex}
              onIndexChange={selection.setImageIndex}
              overlay={<ImageBadges product={product} selection={selection} />}
              thumbs="left"
            />
          </div>

          <div className="pdp-card__info">
            <Headline ctx={ctx} />
            <PriceBlock ctx={ctx} />
            <FlashBanner product={product} />

            <div id="pdp-options" className="pdp-options">
              <VariantPicker ctx={ctx} />
            </div>

            <QtyField ctx={ctx} />
            <ActionGrid ctx={ctx} />
            <ContactGrid ctx={ctx} />
            <ShareRow product={product} />
            <ShortText product={product} />
            <TagList product={product} />
            <TrustBadges />
          </div>
        </div>

        <ProductSections
          product={product}
          mode="tabs"
          include={['description', 'specs', 'reviews']}
          labels={{ description: 'Product Details' }}
          value={section}
          onChange={setSection}
          className="pdp-details"
        />
        <FaqCard product={product} />
        <RelatedProducts product={product} variant="classic" />
      </div>
    </div>
  );
}
