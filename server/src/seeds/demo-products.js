/**
 * Demo catalogue: 5 complete products (+ 3 categories and approved / pending reviews) that cover every
 * case the storefront and admin have to handle. Products start WITHOUT images: upload yours in the admin
 * (Products > Edit). Re-running never touches images you uploaded.
 *
 *   node src/seeds/demo-products.js            create or update the demo data
 *   node src/seeds/demo-products.js --reset    remove it again (products, reviews, categories, their images)
 *
 * Docker: docker compose exec api node src/seeds/demo-products.js
 * Only slugs starting with "demo-" are ever created, changed or deleted.
 */
import { connectDB, disconnectDB } from '../config/db.js';
import { Category } from '../models/Category.js';
import { Product } from '../models/Product.js';
import { ProductReview } from '../models/ProductReview.js';
import { deleteImages } from '../services/imageService.js';
import { env } from '../config/env.js';
import { pathToFileURL } from 'node:url';

const PREFIX = 'demo-';
const REVIEW_EMAIL_DOMAIN = '@demo.example';

const hoursFromNow = (hours) => new Date(Date.now() + hours * 3_600_000);
const daysAgo = (days) => new Date(Date.now() - days * 86_400_000);

/* ------------------------------------------------ categories ------------------------------------------------ */

export const CATEGORIES = [
  { slug: 'demo-body-mist', name: 'Demo Body Mist & Perfume', sortOrder: 901 },
  { slug: 'demo-pickles-shutki', name: 'Demo Pickles & Shutki', sortOrder: 902 },
  { slug: 'demo-wellness', name: 'Demo Wellness Drinks', sortOrder: 903 },
];

/* ------------------------------------------------- products ------------------------------------------------- */

export const PRODUCTS = [
  /* 1. Discount price + variants by size (one sold out) + featured + 6 approved reviews and 1 pending */
  {
    slug: 'demo-lavender-body-mist',
    category: 'demo-body-mist',
    name: 'Demo Lavender Dream Body Mist',
    tags: ['demo', 'body mist', 'lavender', 'fragrance'],
    basePrice: 650,
    discountPrice: 520,
    isFeatured: true,
    trackStock: true,
    lowStockThreshold: 5,
    weightGrams: 180,
    shortDescription: 'A calming lavender and vanilla mist that stays soft on the skin for hours.',
    description: `
<h2>Calm, fresh and long lasting</h2>
<p>Lavender Dream is a light body mist with notes of <strong>French lavender, white musk and warm vanilla</strong>. Spray it after a shower or before bed for a clean, relaxing scent.</p>
<ul>
  <li>Alcohol-light formula, gentle on the skin</li>
  <li>Lasts 4 to 6 hours</li>
  <li>Pocket-friendly bottles, easy to carry</li>
</ul>
<h3>How to use</h3>
<ol>
  <li>Hold the bottle 15 to 20 cm from your skin.</li>
  <li>Spray on neck, wrists and clothes.</li>
  <li>Do not spray near eyes.</li>
</ol>`.trim(),
    metaTitle: 'Lavender Dream Body Mist | Long Lasting Fragrance',
    metaDescription: 'Lavender, white musk and vanilla body mist in 50ml, 100ml and 200ml. Cash on delivery all over Bangladesh.',
    metaKeywords: 'body mist, lavender, fragrance, perfume, Bangladesh',
    attributes: [
      { key: 'Fragrance', value: 'Lavender, white musk, vanilla' },
      { key: 'Skin type', value: 'All skin types' },
      { key: 'Country of origin', value: 'Bangladesh' },
      { key: 'Shelf life', value: '24 months' },
    ],
    variants: [
      { sku: 'DEMO-LAV-50', attributeName: 'Size', attributeValue: '50ml', priceAdjustment: -150, stockQuantity: 40 },
      { sku: 'DEMO-LAV-100', attributeName: 'Size', attributeValue: '100ml', priceAdjustment: 0, stockQuantity: 25 },
      { sku: 'DEMO-LAV-200', attributeName: 'Size', attributeValue: '200ml', priceAdjustment: 350, stockQuantity: 0 }, // sold out
    ],
    faqs: [
      { question: 'Is it safe for sensitive skin?', answer: 'Yes. The formula is alcohol-light and dermatologically tested. If you have a known fragrance allergy, test a small spot first.' },
      { question: 'How long does the scent last?', answer: 'Between 4 and 6 hours, depending on your skin and the weather.' },
      { question: 'Can I return it if I do not like the smell?', answer: 'Unopened bottles can be returned within 7 days. Please contact us on WhatsApp.' },
    ],
    reviews: [
      { name: 'Ayesha Rahman', rating: 5, title: 'Smells heavenly', body: 'The lavender is not too strong and the vanilla makes it so cozy. I use it every night.', days: 3, verified: true },
      { name: 'Nusrat Jahan', rating: 5, title: 'Worth every taka', body: 'Packaging was neat and delivery to Chattogram took 2 days. Will order the 200ml next time.', days: 9, verified: true },
      { name: 'Farhana Akter', rating: 4, title: 'Lovely but fades a bit', body: 'Great scent. It fades after about 3 hours in summer, so I carry the 50ml bottle with me.', days: 15, verified: true },
      { name: 'তানভীর হাসান', rating: 5, title: 'দারুণ সুগন্ধ', body: 'খুব ভালো প্রোডাক্ট, ডেলিভারি দ্রুত ছিল। উপহার হিসেবে দিয়েছি, সবার পছন্দ হয়েছে।', days: 21, verified: false },
      { name: 'Mim Sultana', rating: 4, title: 'Good value', body: 'Nice mist for the price. I wish the cap was a little tighter.', days: 30, verified: true },
      { name: 'Rafi Ahmed', rating: 3, title: 'Okay', body: 'The scent is fine, just not what I expected from the description.', days: 41, verified: false },
      { name: 'Demo Pending Reviewer', rating: 2, title: 'Waiting for approval', body: 'This review is pending, so you can try Approve and Reject in the admin Reviews page.', days: 1, approved: false },
    ],
  },

  /* 2. Live flash sale (countdown) + variants by weight */
  {
    slug: 'demo-mango-pickle',
    category: 'demo-pickles-shutki',
    name: 'Demo Homemade Mango Pickle (Aam Achar)',
    tags: ['demo', 'achar', 'pickle', 'mango', 'homemade'],
    basePrice: 480,
    discountPrice: null,
    flash: { enabled: true, price: 390, startsAt: hoursFromNow(-24), endsAt: hoursFromNow(60) },
    isFeatured: true,
    trackStock: true,
    lowStockThreshold: 10,
    weightGrams: 520,
    shortDescription: 'Sun-dried raw mango pickled in mustard oil with traditional spices. Sweet, sour and spicy.',
    description: `
<h2>Just like grandma made it</h2>
<p>Raw mangoes are sun-dried for three days, then slowly matured in <strong>pure mustard oil</strong> with panch phoron, chili and a little jaggery. No artificial colour, no preservatives.</p>
<table>
  <thead><tr><th>Size</th><th>Serves</th></tr></thead>
  <tbody>
    <tr><td>250g</td><td>1 to 2 weeks</td></tr>
    <tr><td>500g</td><td>3 to 4 weeks</td></tr>
    <tr><td>1kg</td><td>2 months</td></tr>
  </tbody>
</table>
<p>Keep the jar in a cool, dry place and always use a dry spoon.</p>`.trim(),
    metaTitle: 'Homemade Mango Pickle (Aam Achar) | Mustard Oil, No Preservatives',
    metaDescription: 'Traditional mango pickle in 250g, 500g and 1kg jars. Flash sale price for a limited time.',
    metaKeywords: 'mango pickle, aam achar, achar, homemade pickle',
    attributes: [
      { key: 'Main ingredient', value: 'Raw mango' },
      { key: 'Oil', value: 'Pure mustard oil' },
      { key: 'Taste', value: 'Sweet, sour, spicy' },
      { key: 'Shelf life', value: '6 months, unopened' },
    ],
    variants: [
      { sku: 'DEMO-MNG-250', attributeName: 'Weight', attributeValue: '250g', priceAdjustment: -200, stockQuantity: 40 },
      { sku: 'DEMO-MNG-500', attributeName: 'Weight', attributeValue: '500g', priceAdjustment: 0, stockQuantity: 60 },
      { sku: 'DEMO-MNG-1KG', attributeName: 'Weight', attributeValue: '1kg', priceAdjustment: 420, stockQuantity: 15 },
    ],
    faqs: [
      { question: 'Does it contain preservatives?', answer: 'No. The oil and the sun-drying preserve it. Please keep it dry and tightly closed.' },
      { question: 'Is it very spicy?', answer: 'Medium. It is more sour and sweet than hot.' },
    ],
    reviews: [
      { name: 'Shamima Nasrin', rating: 5, title: 'Exactly like village achar', body: 'The mustard oil smell brought back memories. Finished the jar in a week.', days: 4, verified: true },
      { name: 'Jahid Hasan', rating: 5, title: 'Great taste', body: 'Perfect with khichuri. The 1kg jar is the best deal.', days: 12, verified: true },
      { name: 'Rumana Parvin', rating: 4, title: 'Very good', body: 'A little oily for me, but the taste is excellent.', days: 25, verified: false },
      { name: 'Sabbir Khan', rating: 5, title: 'Fast delivery', body: 'Packed well, nothing leaked.', days: 33, verified: true },
    ],
  },

  /* 3. Free shipping, no variants, YouTube video in the description */
  {
    slug: 'demo-shutki-combo-box',
    category: 'demo-pickles-shutki',
    name: 'Demo Premium Shutki Combo Box (1.2 kg)',
    tags: ['demo', 'shutki', 'dry fish', 'combo'],
    basePrice: 1450,
    discountPrice: null,
    isFreeShipping: true,
    trackStock: true,
    stockQuantity: 25,
    lowStockThreshold: 5,
    weightGrams: 1200,
    shortDescription: 'Loitta, churi and rupchanda shutki, cleaned, sun-dried and vacuum packed. Free delivery.',
    description: `
<h2>Three favourite shutki in one box</h2>
<p>A mix of <strong>Loitta (400g), Churi (400g) and Rupchanda (400g)</strong>. Each fish is cleaned, sun-dried without chemicals and vacuum packed to keep the smell inside the pack.</p>
<p>Watch how to cook it:</p>
<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ" title="Cooking video" allowfullscreen loading="lazy"></iframe>
<blockquote>Store in the fridge after opening and use within 3 months.</blockquote>`.trim(),
    metaTitle: 'Premium Shutki Combo Box 1.2kg | Free Delivery',
    metaDescription: 'Loitta, churi and rupchanda dry fish, vacuum packed. Free delivery all over Bangladesh.',
    metaKeywords: 'shutki, dry fish, loitta, churi, rupchanda',
    attributes: [
      { key: 'Net weight', value: '1.2 kg (3 x 400g)' },
      { key: 'Packaging', value: 'Vacuum packed' },
      { key: 'Contains', value: 'Loitta, churi, rupchanda' },
    ],
    variants: [],
    faqs: [
      { question: 'Is delivery really free?', answer: 'Yes, this product ships free anywhere in Bangladesh.' },
      { question: 'How do I remove the smell?', answer: 'Soak the fish in warm water for 10 minutes and rinse twice before cooking.' },
    ],
    reviews: [
      { name: 'Mizanur Rahman', rating: 5, title: 'Clean and fresh', body: 'No sand, no bad smell in the pack. Will buy again.', days: 6, verified: true },
      { name: 'Shirin Akter', rating: 4, title: 'Good quality', body: 'The loitta was the best. Churi was a bit salty.', days: 19, verified: true },
      { name: 'Anwar Hossain', rating: 5, title: 'Free delivery is a bonus', body: 'Arrived in Sylhet in 3 days.', days: 28, verified: false },
    ],
  },

  /* 4. Two option groups, price override variants, low stock variant, discount */
  {
    slug: 'demo-marine-collagen-drink',
    category: 'demo-wellness',
    name: 'Demo Marine Collagen Drink Mix',
    tags: ['demo', 'collagen', 'wellness', 'beauty', 'drink mix'],
    basePrice: 1500,
    discountPrice: 1299,
    trackStock: true,
    lowStockThreshold: 5,
    weightGrams: 300,
    shortDescription: 'Daily collagen drink with vitamin C, in three flavours. Mix one sachet with cold water.',
    description: `
<h2>Beauty from within</h2>
<p>Each sachet gives you <strong>5,000 mg marine collagen peptides</strong> with vitamin C and hyaluronic acid. Mix with 200 ml of cold water and drink once a day.</p>
<ul>
  <li>Supports skin elasticity and hydration</li>
  <li>Sugar-free, sweetened with stevia</li>
  <li>Three flavours: Beetroot, Orange, Mixed Berry</li>
</ul>
<p><em>This product is not a medicine. Consult a doctor if you are pregnant or on medication.</em></p>`.trim(),
    metaTitle: 'Marine Collagen Drink Mix | Beetroot, Orange, Mixed Berry',
    metaDescription: 'Sugar-free marine collagen drink mix with vitamin C. Single pack or box of 6 and 12.',
    metaKeywords: 'collagen, collagen drink, beauty drink, vitamin c',
    attributes: [
      { key: 'Collagen per sachet', value: '5,000 mg' },
      { key: 'Sachets per pack', value: '15' },
      { key: 'Sugar', value: 'Sugar free' },
      { key: 'Shelf life', value: '18 months' },
    ],
    variants: [
      { sku: 'DEMO-COL-BEET', attributeName: 'Flavor', attributeValue: 'Beetroot', priceAdjustment: 0, stockQuantity: 30 },
      { sku: 'DEMO-COL-ORNG', attributeName: 'Flavor', attributeValue: 'Orange', priceAdjustment: 0, stockQuantity: 22 },
      { sku: 'DEMO-COL-BERRY', attributeName: 'Flavor', attributeValue: 'Mixed Berry', priceAdjustment: 0, stockQuantity: 3 }, // low stock
      { sku: 'DEMO-COL-BOX6', attributeName: 'Bundle', attributeValue: 'Box of 6', priceOverride: 6900, stockQuantity: 12 },
      { sku: 'DEMO-COL-BOX12', attributeName: 'Bundle', attributeValue: 'Box of 12', priceOverride: 12500, stockQuantity: 6 },
    ],
    faqs: [
      { question: 'When will I see results?', answer: 'Most people notice better hydration after 4 weeks of daily use.' },
      { question: 'Can I mix it with hot drinks?', answer: 'It is best with cold or room temperature water. Very hot liquids can reduce the vitamin C.' },
      { question: 'Is it halal?', answer: 'Yes. The collagen is from fish and the product is halal certified.' },
    ],
    reviews: [
      { name: 'Tasnim Ara', rating: 5, title: 'My skin feels softer', body: 'Using the beetroot flavour for a month. Tastes better than I expected.', days: 5, verified: true },
      { name: 'Lamia Chowdhury', rating: 4, title: 'Nice flavour', body: 'Orange is my favourite. Takes a few weeks to notice anything.', days: 11, verified: true },
      { name: 'Sadia Islam', rating: 5, title: 'Box of 6 is the best deal', body: 'Saved a lot compared to buying single packs.', days: 18, verified: true },
      { name: 'Priya Das', rating: 3, title: 'Average', body: 'Taste is fine, results are slow. I will try one more month.', days: 27, verified: false },
      { name: 'Nabila Karim', rating: 5, title: 'Recommended', body: 'Good packaging and the sachets are easy to carry.', days: 39, verified: true },
    ],
  },

  /* 5. Sold out, no variants, no reviews */
  {
    slug: 'demo-travel-perfume-set',
    category: 'demo-body-mist',
    name: 'Demo Travel Mini Perfume Gift Set (4 x 15ml)',
    tags: ['demo', 'perfume', 'gift set', 'travel'],
    basePrice: 890,
    discountPrice: null,
    trackStock: true,
    stockQuantity: 0,
    lowStockThreshold: 5,
    weightGrams: 160,
    shortDescription: 'Four pocket-size perfumes in a gift box: Oud, Rose, Ocean and Musk.',
    description: `
<h2>The perfect small gift</h2>
<p>Four <strong>15ml</strong> bottles in a printed gift box. Fits in any bag, ideal for travel or as a surprise for someone special.</p>
<ul>
  <li>Oud Royale</li>
  <li>Rose Garden</li>
  <li>Ocean Breeze</li>
  <li>White Musk</li>
</ul>`.trim(),
    metaTitle: 'Travel Mini Perfume Gift Set (4 x 15ml)',
    metaDescription: 'Four 15ml perfumes in a gift box. Currently out of stock.',
    metaKeywords: 'perfume gift set, mini perfume, travel perfume',
    attributes: [
      { key: 'Bottles', value: '4 x 15 ml' },
      { key: 'Scents', value: 'Oud, Rose, Ocean, Musk' },
      { key: 'Packaging', value: 'Printed gift box' },
    ],
    variants: [],
    faqs: [{ question: 'When will it be back in stock?', answer: 'We restock every month. Message us on WhatsApp and we will tell you the date.' }],
    reviews: [],
  },
];

/* ------------------------------------------------- helpers -------------------------------------------------- */

const withSort = (list) => list.map((item, index) => ({ ...item, sortOrder: index }));

async function upsertCategories() {
  const ids = {};
  for (const data of CATEGORIES) {
    const category = await Category.findOneAndUpdate(
      { slug: data.slug },
      { $set: { ...data, isActive: true, showOnMenu: false } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    ids[data.slug] = category._id;
  }
  return ids;
}

/** The product document for a demo entry. Pure: no database access (tested separately). */
export function buildPayload(data, categoryId, imageBySku = new Map()) {
  const { reviews, category, variants, ...fields } = data; // eslint-disable-line no-unused-vars

  return {
    isActive: true,
    status: 'published',
    flash: { enabled: false, price: null, startsAt: null, endsAt: null },
    isFreeShipping: false,
    isFeatured: false,
    stockQuantity: 0,
    ...fields,
    category: categoryId,
    categories: [],
    attributes: withSort(fields.attributes),
    faqs: withSort(fields.faqs),
    // Images an admin uploaded to a demo variant are kept: variants are matched by SKU.
    variants: withSort(variants).map((variant) => ({ ...variant, imageFile: imageBySku.get(variant.sku) ?? null })),
  };
}

async function upsertProduct(data, categoryIds) {
  const existing = await Product.findOne({ slug: data.slug });
  const imageBySku = new Map((existing?.variants ?? []).map((variant) => [variant.sku, variant.imageFile]));
  const payload = buildPayload(data, categoryIds[data.category], imageBySku);

  if (existing) {
    existing.set(payload); // images are not part of the payload, so uploaded ones stay
    await existing.save();
    return { product: existing, created: false };
  }

  const product = await Product.create({ ...payload, images: [] });
  return { product, created: true };
}

async function replaceReviews(product, reviews) {
  await ProductReview.deleteMany({ product: product._id, reviewerEmail: new RegExp(`${REVIEW_EMAIL_DOMAIN.replace('.', '\\.')}$`) });
  if (!reviews.length) return 0;

  await ProductReview.insertMany(
    reviews.map((review, index) => ({
      product: product._id,
      reviewerName: review.name,
      reviewerEmail: `reviewer${index + 1}.${product.slug}${REVIEW_EMAIL_DOMAIN}`,
      rating: review.rating,
      title: review.title ?? null,
      body: review.body ?? null,
      isApproved: review.approved !== false,
      isVerifiedPurchase: Boolean(review.verified),
      createdAt: daysAgo(review.days ?? 1),
      updatedAt: daysAgo(review.days ?? 1),
    }))
  );
  return reviews.length;
}

/** Same numbers the reviews module keeps on the product (approved reviews only). */
async function syncRating(productId) {
  const [row] = await ProductReview.aggregate([
    { $match: { product: productId, isApproved: true } },
    { $group: { _id: null, average: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  const average = row ? Math.round(row.average * 10) / 10 : 0;
  const count = row?.count ?? 0;
  await Product.updateOne({ _id: productId }, { $set: { 'rating.average': average, 'rating.count': count } }, { timestamps: false });
  return { average, count };
}

async function resetDemo() {
  const products = await Product.find({ slug: { $regex: `^${PREFIX}` } });
  const ids = products.map((product) => product._id);

  const files = products.flatMap((product) => [
    ...product.images.map((image) => image.file),
    ...product.variants.map((variant) => variant.imageFile),
    product.ogImage,
  ]);
  await deleteImages(files);

  const reviews = await ProductReview.deleteMany({ product: { $in: ids } });
  const removedProducts = await Product.deleteMany({ _id: { $in: ids } });
  const categories = await Category.deleteMany({ slug: { $regex: `^${PREFIX}` } });

  console.log(`Removed ${removedProducts.deletedCount} products, ${reviews.deletedCount} reviews, ${categories.deletedCount} categories.`);
}

async function createDemo() {
  const categoryIds = await upsertCategories();
  console.log(`Categories ready: ${CATEGORIES.map((c) => c.slug).join(', ')}`);

  const storefront = env.storefrontUrl;
  console.log('');

  for (const data of PRODUCTS) {
    const { product, created } = await upsertProduct(data, categoryIds);
    const reviewCount = await replaceReviews(product, data.reviews);
    const rating = await syncRating(product._id);

    console.log(
      `${created ? 'Created' : 'Updated'}  ${product.slug}\n` +
        `          ৳${product.discountPrice ?? product.basePrice}` +
        `${product.flash?.enabled ? ' (flash sale live)' : ''}` +
        `  | variants: ${product.variants.length}  | stock: ${product.stockQuantity}` +
        `  | reviews: ${reviewCount} (rating ${rating.average} from ${rating.count} approved)\n` +
        `          ${storefront}/shop/${product.slug}`
    );
  }

  console.log('\nDone. Open each product in the admin and upload its images, then check the storefront links above.');
  console.log('Remove everything later with: node src/seeds/demo-products.js --reset');
}

async function run() {
  await connectDB();
  if (process.argv.includes('--reset')) await resetDemo();
  else await createDemo();
  await disconnectDB();
}

// Import-safe: the tests load this file without touching the database.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run().catch(async (error) => {
    console.error('Demo products failed:', error);
    await disconnectDB().catch(() => {});
    process.exit(1);
  });
}