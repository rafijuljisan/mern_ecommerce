import {
  Activity,
  Facebook,
  GalleryHorizontal,
  Globe,
  Instagram,
  Megaphone,
  MessageCircle,
  PackageCheck,
  Palette,
  Search,
  Share2,
  ShoppingCart,
  Store,
  Truck,
  Twitter,
  Youtube,
} from 'lucide-react';

/**
 * Describes every setting the admin can edit. The Settings page is rendered from this file.
 *
 * Field options:
 *   type        text | email | url | tel | number | textarea | select | switch | secret | range | image
 *   public      true = exposed on GET /api/settings/public (storefront-safe). Default false.
 *   dependsOn   key of a switch; the field is disabled while that switch is off
 *   warning     message shown while the field has a value (e.g. test mode)
 *   urlKey      (image) companion key that stores the absolute URL of the large image
 *
 * Group options: custom (theme | checkoutMatrix | carrybeeStores), preview (serp | announcement | orderNumber).
 */
const field = (key, label, type, extra = {}) => ({ key, label, type, ...extra });

/* -------------------------------- checkout field rows -------------------------------- */

export const CHECKOUT_ROWS = [
  { id: 'email', label: 'Email address', requiredDefault: true },
  { id: 'phone', label: 'Phone number', requiredDefault: true },
  { id: 'address', label: 'Shipping address', requiredDefault: true },
  { id: 'city', label: 'City', requiredDefault: true },
  { id: 'postal', label: 'Postal code', requiredDefault: false },
  { id: 'notes', label: 'Order notes', noRequired: true },
  { id: 'weight', label: 'Package weight', requiredDefault: false },
  { id: 'zone', label: 'Delivery zone', requiredDefault: true },
];

const checkoutFields = CHECKOUT_ROWS.flatMap((row) => [
  field(`checkout_${row.id}_visible`, `${row.label} visible`, 'switch', { default: true, public: true }),
  ...(row.noRequired
    ? []
    : [
        field(`checkout_${row.id}_required`, `${row.label} required`, 'switch', {
          default: row.requiredDefault,
          public: true,
        }),
      ]),
]);

/* ------------------------------------- sections ------------------------------------- */

export const SECTIONS = [
  {
    id: 'store',
    label: 'Store profile',
    group: 'Store',
    icon: Store,
    description: 'The basics customers see across your storefront, emails and invoices.',
    groups: [
      {
        id: 'details',
        title: 'Store details',
        fields: [
          field('store_name', 'Store name', 'text', {
            required: true,
            maxLength: 255,
            public: true,
            placeholder: 'Your store name',
            description: 'Shown in the header, emails and invoices.',
          }),
          field('store_slogan', 'Slogan', 'text', {
            maxLength: 255,
            public: true,
            placeholder: 'e.g. Fresh, fast and trusted',
            description: 'A short tagline displayed beside your store name.',
          }),
          field('store_currency', 'Currency symbol', 'text', {
            required: true,
            maxLength: 5,
            default: '৳',
            public: true,
            description: 'Printed before every price.',
          }),
        ],
      },
      {
        id: 'contact',
        title: 'Contact',
        description: 'Shown in the footer and on the contact page.',
        fields: [
          field('store_email', 'Support email', 'email', {
            required: true,
            public: true,
            placeholder: 'support@yourstore.com',
            description: 'Customers can reach you here.',
          }),
          field('store_phone', 'Public phone', 'tel', {
            maxLength: 20,
            public: true,
            placeholder: '01XXXXXXXXX',
            description: 'Displayed as your hotline.',
          }),
          field('store_address', 'Physical address', 'textarea', {
            maxLength: 500,
            rows: 3,
            public: true,
            description: 'Your shop or warehouse address.',
          }),
        ],
      },
      {
        id: 'map',
        title: 'Map',
        keywords: 'google maps embed iframe location',
        fields: [
          field('google_map_embed', 'Google Maps embed code', 'textarea', {
            rows: 4,
            public: true,
            placeholder: '<iframe src="https://www.google.com/maps/embed?..." width="600" height="450"></iframe>',
            pattern: /^<iframe[^>]*\ssrc=["']https:\/\/www\.google\.com\/maps\/embed[^>]*>\s*<\/iframe>$/i,
            patternMessage: 'Paste the full iframe code from Google Maps (Share → Embed a map → Copy HTML).',
            description: 'Google Maps → search your business → Share → Embed a map → Copy HTML.',
          }),
        ],
      },
    ],
  },

  {
    id: 'branding',
    label: 'Branding & theme',
    group: 'Store',
    icon: Palette,
    description: 'Your logo, icon and colours. Theme changes preview live across this admin.',
    groups: [
      {
        id: 'identity',
        title: 'Logo & icon',
        fields: [
          field('store_logo', 'Store logo', 'image', {
            public: true,
            maxMB: 2,
            tile: 'wide',
            description: 'Shown in the storefront header and on invoices. Recommended 400×100 px, PNG or WebP.',
          }),
          field('store_favicon', 'Browser icon (favicon)', 'image', {
            public: true,
            maxMB: 0.5,
            tile: 'square',
            description: 'Square image, at least 64×64 px. ICO files are not supported; use PNG.',
          }),
        ],
      },
      {
        id: 'theme',
        title: 'Theme',
        description: 'One theme for the whole store: this admin and your storefront both follow it.',
        keywords: 'colour color primary accent indigo blue orange green red violet caravan glass ocean dark light font corners storefront',
        custom: 'theme',
        fields: [
          field('store_theme', 'Storefront theme', 'select', { default: 'indigo', required: true, public: true }),
        ],
      },
      {
        id: 'name-beside-logo',
        title: 'Store name beside the logo',
        description: 'Shows your store name after the logo image. Only applies when a logo image is uploaded.',
        keywords: 'header footer brand text size',
        fields: [
          field('caravan_name_show_desktop', 'Header, desktop', 'switch', {
            default: false,
            public: true,
            description: 'Screens wider than 768 px.',
          }),
          field('caravan_name_show_mobile', 'Header, mobile', 'switch', {
            default: false,
            public: true,
            description: 'Screens 768 px and narrower.',
          }),
          field('caravan_name_show_footer', 'Footer', 'switch', {
            default: false,
            public: true,
            description: 'All screen sizes.',
          }),
          field('caravan_name_size_desktop', 'Text size, desktop', 'range', {
            default: '22',
            min: 12,
            max: 48,
            unit: 'px',
            integer: true,
            public: true,
          }),
          field('caravan_name_size_mobile', 'Text size, mobile', 'range', {
            default: '16',
            min: 10,
            max: 32,
            unit: 'px',
            integer: true,
            public: true,
          }),
        ],
      },
      {
        id: 'storefront-chrome',
        title: 'Header & footer',
        description: 'Text shown in the strip above the header, under the logo and in the footer.',
        keywords: 'topbar offer hotline subtitle payment methods trade licence footer',
        fields: [
          field('shop_topbar_text', 'Top bar offer text', 'text', {
            default: '',
            public: true,
            maxLength: 160,
            placeholder: 'Free delivery on orders over ৳2,000',
            description: 'Leave empty to show the free-delivery message automatically (when a free-shipping amount is set).',
          }),
          field('shop_hotline_hours', 'Hotline hours', 'text', {
            default: '',
            public: true,
            maxLength: 60,
            placeholder: '9am – 10pm',
          }),
          field('shop_logo_subtitle', 'Text under the store name', 'text', {
            default: '',
            public: true,
            maxLength: 40,
            description: 'Small caption under the store name when no logo image is uploaded.',
          }),
          field('shop_payment_methods', 'Payment methods', 'text', {
            default: 'bKash,Nagad,Rocket,VISA,COD',
            public: true,
            maxLength: 200,
            description: 'Comma separated. Shown as small chips in the footer.',
          }),
          field('shop_trade_license', 'Trade licence number', 'text', {
            default: '',
            public: true,
            maxLength: 60,
          }),
        ],
      },
    ],
  },

  {
    id: 'hero',
    label: 'Hero & slider',
    group: 'Store',
    icon: GalleryHorizontal,
    description: 'The home page hero: its slides and banners, its look and animation, and the text and buttons beside it.',
    groups: [
      {
        id: 'hero-slides',
        title: 'Slides & banners',
        description: 'Add, edit, switch on or off and delete the home page sliders and side banners. Changes here save instantly, without the Save bar.',
        keywords: 'slide slides slider banner banners side image mobile photo product reveal transparent png upload add',
        custom: 'slides',
      },
      {
        id: 'storefront-hero',
        title: 'Hero style & animation',
        description: 'Style, size and animation of the hero. Slides, product images and colours come from “Slides & banners” above.',
        keywords: 'hero slider style width full container padding height gradient background reveal circle animation autoplay arrows dots',
        fields: [
          field('shop_hero_style', 'Hero style', 'select', {
            default: 'classic',
            public: true,
            options: [
              { value: 'classic', label: 'Classic banner slider (photo banners)' },
              { value: 'reveal', label: 'Product reveal (transparent PNG products)' },
            ],
            description: 'Product reveal needs transparent PNG images in the banners.',
          }),
          field('shop_hero_width', 'Hero width', 'select', {
            default: 'default',
            public: true,
            options: [
              { value: 'default', label: 'Site default (1280px)' },
              { value: '1200', label: '1200px' },
              { value: '1360', label: '1360px' },
              { value: '1440', label: '1440px' },
              { value: '1600', label: '1600px' },
              { value: 'full', label: 'Full width (edge to edge)' },
              { value: 'custom', label: 'Custom…' },
            ],
            description: 'Applies to the hero only, not the header or the rest of the page.',
          }),
          field('shop_hero_width_custom', 'Custom width', 'number', {
            default: '1200',
            public: true,
            min: 600,
            integer: true,
            description: 'Pixels (600 to 2400). Used only when Hero width is “Custom”.',
          }),
          field('shop_hero_padding', 'Inner padding', 'select', {
            default: 'compact',
            public: true,
            options: [
              { value: 'none', label: 'None' },
              { value: 'compact', label: 'Compact' },
              { value: 'comfortable', label: 'Comfortable' },
              { value: 'spacious', label: 'Spacious' },
            ],
          }),
          field('shop_hero_height', 'Hero height', 'select', {
            default: 'medium',
            public: true,
            options: [
              { value: 'compact', label: 'Compact (about 420px)' },
              { value: 'medium', label: 'Medium (about 520px)' },
              { value: 'tall', label: 'Tall (about 620px)' },
              { value: 'screen', label: 'Fill the screen' },
            ],
          }),
          field('shop_hero_card', 'Card look', 'switch', {
            default: true,
            public: true,
            description: 'Rounded corners, border and shadow. Ignored when the width is Full width.',
          }),
          field('shop_hero_bg', 'Background', 'select', {
            default: 'auto_light',
            public: true,
            options: [
              { value: 'auto_light', label: 'Auto from product colours, light' },
              { value: 'auto_deep', label: 'Auto from product colours, deep' },
              { value: 'theme', label: 'Theme gradient (ignore product colours)' },
            ],
            description: 'Product reveal only. Colours can be overridden per slide in Banners.',
          }),
          field('shop_hero_reveal', 'Reveal effect', 'select', {
            default: 'circle',
            public: true,
            options: [
              { value: 'circle', label: 'Circular sweep (bottom right to bottom left)' },
              { value: 'fade', label: 'Fade and rise' },
            ],
          }),
          field('shop_hero_shadow', 'Floor shadow', 'switch', {
            default: true,
            public: true,
            description: 'A soft shadow under each product so it looks grounded.',
          }),
          field('shop_hero_interval', 'Autoplay speed', 'range', {
            default: '6',
            min: 3,
            max: 15,
            unit: 's',
            integer: true,
            public: true,
          }),
          field('shop_hero_arrows', 'Show arrows', 'switch', { default: true, public: true }),
          field('shop_hero_dots', 'Show dots', 'switch', { default: true, public: true }),
        ],
      },
      {
        id: 'storefront-home',
        title: 'Home page',
        description: 'Headline and buttons of the hero (used when a slide has no text of its own), plus the story section on the home page.',
        keywords: 'hero headline title buttons story about brand points',
        fields: [
          field('shop_hero_title', 'Hero headline', 'text', {
            default: '',
            public: true,
            maxLength: 120,
            description: 'Leave empty to use the store name.',
          }),
          field('shop_hero_text', 'Hero text', 'textarea', {
            default: '',
            public: true,
            maxLength: 300,
            rows: 3,
            description: 'Leave empty to use the store slogan.',
          }),
          field('shop_hero_btn_primary', 'Main button label', 'text', {
            default: 'Shop now',
            public: true,
            maxLength: 30,
          }),
          field('shop_hero_btn_secondary', 'Second button label', 'text', {
            default: '',
            public: true,
            maxLength: 30,
            description: 'Scrolls to the story section. Shown only when the story below has content.',
          }),
          field('shop_story_title', 'Story title', 'text', { default: '', public: true, maxLength: 120 }),
          field('shop_story_text', 'Story text', 'textarea', { default: '', public: true, maxLength: 1500, rows: 5 }),
          field('shop_story_points', 'Story highlights', 'textarea', {
            default: '',
            public: true,
            maxLength: 600,
            rows: 4,
            description: 'One highlight per line. Each gets a check mark.',
          }),
          field('shop_story_image', 'Story image', 'image', {
            public: true,
            maxMB: 3,
            tile: 'wide',
            description: 'Shown next to the story text. Recommended 1200×900 px.',
          }),
        ],
      },
    ],
  },

  {
    id: 'orders',
    label: 'Orders & shipping',
    group: 'Sales',
    icon: PackageCheck,
    description: 'Default delivery charges and how order numbers look.',
    groups: [
      {
        id: 'shipping',
        title: 'Shipping',
        fields: [
          field('shipping_cost', 'Base shipping cost', 'number', {
            required: true,
            min: 0,
            step: 0.01,
            default: '0',
            prefix: '৳',
            public: true,
            description: 'Used when no delivery zone price applies.',
          }),
          field('free_shipping_above', 'Free shipping threshold', 'number', {
            required: true,
            min: 0,
            step: 0.01,
            default: '0',
            prefix: '৳',
            public: true,
            description: 'Orders above this amount get free shipping.',
          }),
        ],
      },
      {
        id: 'policies',
        title: 'Store policies',
        description:
          'Numbers used on the Return, Shipping, Privacy and Contact pages. The rest of each policy comes from your store profile and shipping settings.',
        keywords: 'return refund days processing time policy terms last updated',
        fields: [
          field('policy_return_days', 'Return window (days)', 'number', {
            min: 0,
            max: 365,
            step: 1,
            default: '30',
            public: true,
            description: 'How long customers have to return an item. Use 0 if you do not accept returns.',
          }),
          field('policy_refund_days', 'Refund time (days)', 'number', {
            min: 0,
            max: 90,
            step: 1,
            default: '7',
            public: true,
            description: 'How long an approved refund usually takes. Use 0 to hide this sentence.',
          }),
          field('policy_return_shipping', 'Who pays return shipping', 'select', {
            default: 'customer',
            public: true,
            options: [
              { value: 'customer', label: 'The customer' },
              { value: 'store', label: 'The store' },
            ],
          }),
          field('policy_processing_min_days', 'Order processing: from (days)', 'number', {
            min: 0,
            max: 30,
            step: 1,
            default: '1',
            public: true,
          }),
          field('policy_processing_max_days', 'Order processing: to (days)', 'number', {
            min: 0,
            max: 60,
            step: 1,
            default: '3',
            public: true,
            description: 'Business days before an order is handed to the courier.',
          }),
          field('policy_response_hours', 'Support reply time (hours)', 'number', {
            min: 1,
            max: 168,
            step: 1,
            default: '24',
            public: true,
          }),
          field('policy_last_updated', 'Policies last updated', 'text', {
            maxLength: 40,
            public: true,
            placeholder: 'e.g. 15 December 2026',
            description: 'Shown at the bottom of each policy page. Leave empty to hide it.',
          }),
        ],
      },
      {
        id: 'numbering',
        title: 'Order numbers',
        preview: 'orderNumber',
        fields: [
          field('order_prefix', 'Order number prefix', 'text', {
            required: true,
            maxLength: 10,
            default: 'ORD',
            placeholder: 'ORD',
            description: 'Printed before the order number.',
          }),
        ],
      },
    ],
  },

  {
    id: 'checkout',
    label: 'Checkout',
    group: 'Sales',
    icon: ShoppingCart,
    description: 'Choose how customers order and which details you collect. Also applies to landing pages.',
    groups: [
      {
        id: 'language',
        title: 'Checkout language',
        description:
          'Offer a Bangla version of the cart, checkout, quick checkout and order confirmation. Customers can still switch language themselves.',
        keywords: 'bangla bengali language translate bn english checkout',
        fields: [
          field('checkout_bangla_enabled', 'Offer Bangla', 'switch', {
            default: false,
            public: true,
            description: 'On: customers see an English / বাংলা switch. Off: checkout stays in English.',
          }),
          field('checkout_default_language', 'Default language', 'select', {
            default: 'en',
            public: true,
            dependsOn: 'checkout_bangla_enabled',
            description: 'Shown to first-time visitors. A customer who picks a language keeps their own choice.',
            options: [
              { value: 'en', label: 'English' },
              { value: 'bn', label: 'বাংলা (Bangla)' },
            ],
          }),
        ],
      },
      {
        id: 'mode',
        title: 'Checkout mode',
        fields: [
          field('full_checkout_enabled', 'Full cart and checkout pages', 'switch', {
            default: true,
            public: true,
            description:
              'On: customers can use the cart, the checkout page and quick checkout. Off: quick checkout is the only way to order.',
          }),
        ],
      },
      {
        id: 'fields',
        title: 'Checkout fields',
        description: 'Control which fields appear and which are mandatory.',
        keywords: 'email phone address city postal notes weight zone required optional visible',
        custom: 'checkoutMatrix',
        fields: checkoutFields,
      },
    ],
  },

  {
    id: 'social',
    label: 'Social links',
    group: 'Marketing',
    icon: Share2,
    description: 'Profiles linked from your storefront footer.',
    groups: [
      {
        id: 'profiles',
        title: 'Profiles',
        fields: [
          field('facebook', 'Facebook page', 'url', { maxLength: 255, public: true, icon: Facebook, placeholder: 'https://facebook.com/yourpage' }),
          field('instagram', 'Instagram', 'url', { maxLength: 255, public: true, icon: Instagram, placeholder: 'https://instagram.com/yourhandle' }),
          field('twitter', 'X (Twitter)', 'url', { maxLength: 255, public: true, icon: Twitter, placeholder: 'https://x.com/yourhandle' }),
          field('youtube', 'YouTube channel', 'url', { maxLength: 255, public: true, icon: Youtube, placeholder: 'https://youtube.com/@yourchannel' }),
          field('tiktok', 'TikTok', 'url', { maxLength: 255, public: true, icon: Globe, placeholder: 'https://tiktok.com/@yourhandle' }),
          field('whatsapp', 'WhatsApp number', 'tel', {
            maxLength: 20,
            public: true,
            icon: MessageCircle,
            placeholder: '+8801XXXXXXXXX',
            description: 'Include the country code.',
          }),
        ],
      },
    ],
  },

  {
    id: 'seo',
    label: 'SEO & sharing',
    group: 'Marketing',
    icon: Search,
    description: 'How your store appears in search results and when links are shared.',
    groups: [
      {
        id: 'search',
        title: 'Search appearance',
        preview: 'serp',
        keywords: 'google meta description snippet',
        fields: [
          field('seo_default_description', 'Default description', 'textarea', {
            maxLength: 300,
            rows: 3,
            public: true,
            placeholder: 'Used on pages without their own description',
            description: 'Aim for 150–160 characters.',
          }),
          field('seo_home_description', 'Home page description', 'textarea', {
            maxLength: 300,
            rows: 3,
            public: true,
            placeholder: 'What Google shows for your home page',
          }),
        ],
      },
      {
        id: 'share-image',
        title: 'Social sharing image',
        keywords: 'og open graph facebook whatsapp preview',
        fields: [
          field('seo_og_image_path', 'Default share image', 'image', {
            urlKey: 'seo_default_og_image',
            public: true,
            maxMB: 4,
            tile: 'wide',
            description: 'Shown when links are shared on Facebook or WhatsApp. Recommended 1200×630 px.',
          }),
        ],
      },
    ],
  },

  {
    id: 'announcement',
    label: 'Announcement bar',
    group: 'Marketing',
    icon: Megaphone,
    description: 'A scrolling message for offers and notices.',
    groups: [
      {
        id: 'bar',
        title: 'Messages',
        preview: 'announcement',
        fields: [
          field('scroller_enabled', 'Show announcement bar', 'switch', {
            default: false,
            public: true,
            description: 'When off, the bar is hidden everywhere regardless of the placements below.',
          }),
          field('scroller_text', 'Messages', 'textarea', {
            maxLength: 1500,
            rows: 5,
            public: true,
            dependsOn: 'scroller_enabled',
            placeholder: 'Cash on delivery all over Bangladesh\nFree delivery on big orders',
            description: 'One message per line. They scroll one after another, separated by a ✦.',
          }),
        ],
      },
      {
        id: 'placements',
        title: 'Where to show it',
        fields: [
          field('scroller_show_top', 'Top of the site', 'switch', {
            default: true,
            public: true,
            dependsOn: 'scroller_enabled',
            description: 'Full-width bar above the header on every shop page.',
          }),
          field('scroller_show_checkout', 'Checkout page', 'switch', {
            default: true,
            public: true,
            dependsOn: 'scroller_enabled',
            description: 'Above the confirm button on the full checkout page.',
          }),
          field('scroller_show_quick_checkout', 'Quick checkout drawer', 'switch', {
            default: true,
            public: true,
            dependsOn: 'scroller_enabled',
            description: 'Above the confirm button in the side drawer.',
          }),
          field('scroller_show_landing', 'Landing pages', 'switch', {
            default: true,
            public: true,
            dependsOn: 'scroller_enabled',
            description: 'Wherever a landing page places the bar.',
          }),
        ],
      },
    ],
  },

  {
    id: 'tracking',
    label: 'Tracking & analytics',
    group: 'Integrations',
    icon: Activity,
    description: 'Connect analytics and ad platforms. Server-side tokens are never exposed to the storefront.',
    groups: [
      {
        id: 'ga4',
        title: 'Google Analytics 4',
        fields: [
          field('ga4_enabled', 'Enable GA4', 'switch', { default: true, public: true }),
          field('ga4_measurement_id', 'Measurement ID', 'text', {
            maxLength: 50,
            public: true,
            placeholder: 'G-XXXXXXXXXX',
            description: 'GA4 → Admin → Data streams.',
          }),
        ],
      },
      {
        id: 'facebook',
        title: 'Facebook Pixel & Conversions API',
        keywords: 'meta capi pixel cloudflare worker test events',
        fields: [
          field('facebook_pixel_enabled', 'Enable pixel', 'switch', { default: true, public: true }),
          field('facebook_pixel_id', 'Pixel ID', 'text', {
            maxLength: 50,
            public: true,
            placeholder: '123456789012345',
            description: 'Found in Meta Events Manager.',
          }),
          field('facebook_conversions_api_token', 'Conversions API token', 'secret', {
            maxLength: 500,
            placeholder: 'Server-side access token',
            description: 'Events Manager → Settings → Conversions API → Generate access token.',
          }),
          field('cf_worker_url', 'Cloudflare Worker URL', 'url', {
            maxLength: 500,
            placeholder: 'https://fb-capi.yourname.workers.dev',
            description: 'Purchase events are sent through this worker, keeping your token off the server.',
          }),
          field('fb_test_event_code', 'Test event code', 'text', {
            maxLength: 50,
            placeholder: 'TEST12345',
            description: 'Events Manager → Test events. Leave empty for live traffic.',
            warning:
              'Test mode is active: server-side events are tagged as test events and excluded from ad reporting. Clear this field after testing.',
          }),
        ],
      },
      {
        id: 'tiktok',
        title: 'TikTok Pixel & Events API',
        fields: [
          field('tiktok_pixel_enabled', 'Enable TikTok', 'switch', { default: true, public: true }),
          field('tiktok_pixel_id', 'Pixel ID', 'text', {
            maxLength: 50,
            public: true,
            placeholder: 'CXXXXXXXXXXXXXXXXXXX',
            description: 'TikTok Events Manager → Web events. Leave empty to keep TikTok off.',
          }),
          field('tiktok_access_token', 'Events API access token', 'secret', {
            maxLength: 500,
            placeholder: 'Server-side access token',
            description: 'Sent to the Cloudflare Worker with each event.',
          }),
          field('tiktok_test_event_code', 'Test event code', 'text', {
            maxLength: 50,
            placeholder: 'TEST12345',
            warning:
              'Test mode is active: server-side TikTok events are tagged as test events. Clear this field after testing.',
          }),
        ],
      },
    ],
  },

  {
    id: 'couriers',
    label: 'Couriers',
    group: 'Integrations',
    icon: Truck,
    description: 'Credentials and defaults for the courier services you book parcels with.',
    groups: [
      {
        id: 'carrybee',
        title: 'Carrybee',
        fields: [
          field('carrybee_environment', 'Environment', 'select', {
            default: 'sandbox',
            options: [
              { value: 'sandbox', label: 'Sandbox (testing)' },
              { value: 'production', label: 'Production (live)' },
            ],
          }),
          field('carrybee_client_id', 'Client ID', 'text', { maxLength: 255 }),
          field('carrybee_client_secret', 'Client secret', 'secret', { maxLength: 255 }),
          field('carrybee_client_context', 'Client context', 'text', { maxLength: 255 }),
          field('carrybee_webhook_secret', 'Webhook secret', 'secret', {
            maxLength: 255,
            description: 'Must exactly match the secret on Carrybee’s Webhook Integration page.',
          }),
        ],
      },
      {
        id: 'carrybee-stores',
        title: 'Carrybee pickup stores',
        description: 'Create each store in the Carrybee dashboard first, then add its ID here.',
        keywords: 'carrybee store id default pickup',
        custom: 'carrybeeStores',
        fields: [],
      },
      {
        id: 'steadfast',
        title: 'Steadfast',
        description: 'Credentials from your Steadfast merchant panel → API Support.',
        fields: [
          field('steadfast_api_key', 'API key', 'secret', { maxLength: 255 }),
          field('steadfast_secret_key', 'Secret key', 'secret', { maxLength: 255 }),
          field('steadfast_merchant_id', 'Merchant ID', 'text', {
            maxLength: 100,
            description: 'Steadfast’s API does not return this, so enter it manually. It is printed on shipping labels.',
          }),
          field('steadfast_webhook_token', 'Webhook auth token', 'secret', {
            maxLength: 255,
            description: 'Must exactly match the Auth Token on Steadfast’s Webhook Integration page.',
          }),
        ],
      },
      {
        id: 'steadfast-pickup',
        title: 'Steadfast pickup defaults',
        description: 'Used by the Pickup button on the orders page. Add a pickup address in Steadfast first.',
        keywords: 'steadfast pickup thana rider',
        fields: [
          field('steadfast_pickup_address_id', 'Pickup address ID', 'number', {
            integer: true,
            min: 1,
            placeholder: 'e.g. 42',
          }),
          field('steadfast_pickup_police_station_id', 'Pickup thana ID', 'number', {
            integer: true,
            min: 1,
            placeholder: 'Thana ID',
          }),
          field('steadfast_pickup_address', 'Pickup address', 'text', {
            maxLength: 255,
            placeholder: 'House 17/1, Road 3/A, Dhanmondi, Dhaka',
          }),
          field('steadfast_pickup_contact', 'Rider contact number', 'tel', {
            placeholder: '01712345678',
            pattern: /^01[3-9][0-9]{8}$/,
            patternMessage: 'Enter 11 digits starting with 013–019.',
          }),
        ],
      },
    ],
  },
];

/* ------------------------------------- derived data ------------------------------------- */

const declared = SECTIONS.flatMap((section) => section.groups.flatMap((group) => group.fields ?? []));

// A companion key (e.g. the absolute OG image URL) is stored next to its image reference.
const companions = declared
  .filter((item) => item.urlKey)
  .map((item) => ({ key: item.urlKey, label: item.label, type: 'text', default: '', public: true, hidden: true }));

export const FIELDS = [...declared, ...companions];
export const FIELD_BY_KEY = Object.fromEntries(FIELDS.map((item) => [item.key, item]));
export const IMAGE_KEYS = declared.filter((item) => item.type === 'image').map((item) => item.key);

/** setting key => section id (used for unsaved/error markers and jumping to errors). */
export const KEY_SECTION = { carrybee_stores: 'couriers' };
for (const section of SECTIONS) {
  for (const group of section.groups) {
    for (const item of group.fields ?? []) {
      KEY_SECTION[item.key] = section.id;
      if (item.urlKey) KEY_SECTION[item.urlKey] = section.id;
    }
  }
}

/** Sections and groups matching a search query. Matching groups are kept whole. */
export function filterSections(query) {
  const needle = query.trim().toLowerCase();
  if (!needle) return SECTIONS;

  const result = [];

  for (const section of SECTIONS) {
    const groups = [];

    for (const group of section.groups) {
      const groupText = `${section.label} ${group.title} ${group.description ?? ''} ${group.keywords ?? ''}`.toLowerCase();

      if (groupText.includes(needle)) {
        groups.push(group);
      } else if (!group.custom) {
        const matched = (group.fields ?? []).filter((item) =>
          `${item.label} ${item.key} ${item.description ?? ''} ${item.placeholder ?? ''}`.toLowerCase().includes(needle)
        );
        if (matched.length > 0) groups.push({ ...group, fields: matched });
      }
    }

    if (groups.length > 0) result.push({ ...section, groups });
  }

  return result;
}