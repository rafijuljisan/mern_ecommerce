import { DEFAULT_THEME_ID } from '@/lib/themes';

const CACHE_KEY = 'sf:settings:v1';
const TRUTHY = new Set([true, 1, '1', 'true', 'yes', 'on']);

const str = (value, fallback = '') => {
  const text = value == null ? '' : String(value).trim();
  return text || fallback;
};

/** The Laravel panel stored flags as "1"/"0" strings; accept those as well as real booleans. */
const bool = (value, fallback = false) => {
  if (value === null || value === undefined || value === '') return fallback;
  return TRUTHY.has(typeof value === 'string' ? value.toLowerCase() : value);
};

const int = (value, fallback, min, max) => {
  const number = Math.round(Number(value));
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
};

/** A text setting that must be one of `allowed`; anything else (or missing) falls back. */
const pick = (value, allowed, fallback) => {
  const text = str(value).toLowerCase();
  return allowed.includes(text) ? text : fallback;
};

const amount = (value) => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : 0;
};

/**
 * GET /api/settings/public returns a flat { key: value } object where any value may be missing.
 * This turns it into a typed, fully defaulted structure so components never parse settings themselves.
 */
export function normalizeSettings(raw = {}) {
  return {
    store: {
      name: str(raw.store_name, 'Store'),
      slogan: str(raw.store_slogan),
      currency: str(raw.store_currency, '৳'),
      email: str(raw.store_email),
      phone: str(raw.store_phone),
      address: str(raw.store_address),
      mapEmbed: str(raw.google_map_embed),
      logo: str(raw.store_logo) || null,
      favicon: str(raw.store_favicon) || null,
    },
    brandName: {
      showDesktop: bool(raw.caravan_name_show_desktop),
      showMobile: bool(raw.caravan_name_show_mobile),
      showFooter: bool(raw.caravan_name_show_footer),
      sizeDesktop: int(raw.caravan_name_size_desktop, 22, 12, 48),
      sizeMobile: int(raw.caravan_name_size_mobile, 16, 10, 32),
    },
    // The look comes only from the store theme. The old shop_mode / shop_accent / shop_accent_color /
    // shop_font / shop_radius overrides were removed from the admin, so any value still stored for
    // them is ignored. The keys stay so resolveLook() and the dev playground keep their shape.
    appearance: {
      theme: str(raw.store_theme, DEFAULT_THEME_ID),
      mode: 'preset',
      accent: 'preset',
      accentColor: '',
      font: 'preset',
      radius: 'preset',
    },
    hero: {
      title: str(raw.shop_hero_title),
      text: str(raw.shop_hero_text),
      primaryLabel: str(raw.shop_hero_btn_primary, 'Shop now'),
      secondaryLabel: str(raw.shop_hero_btn_secondary),
      style: pick(raw.shop_hero_style, ['classic', 'reveal'], 'classic'),
      width: pick(raw.shop_hero_width, ['default', '1200', '1360', '1440', '1600', 'full', 'custom'], 'default'),
      widthCustom: int(raw.shop_hero_width_custom, 1200, 600, 2400),
      padding: pick(raw.shop_hero_padding, ['none', 'compact', 'comfortable', 'spacious'], 'compact'),
      height: pick(raw.shop_hero_height, ['compact', 'medium', 'tall', 'screen'], 'medium'),
      card: bool(raw.shop_hero_card, true),
      background: pick(raw.shop_hero_bg, ['auto_light', 'auto_deep', 'theme'], 'auto_light'),
      reveal: pick(raw.shop_hero_reveal, ['circle', 'fade'], 'circle'),
      shadow: bool(raw.shop_hero_shadow, true),
      interval: int(raw.shop_hero_interval, 6, 3, 15),
      arrows: bool(raw.shop_hero_arrows, true),
      dots: bool(raw.shop_hero_dots, true),
    },
    story: {
      title: str(raw.shop_story_title),
      text: str(raw.shop_story_text),
      points: str(raw.shop_story_points).split(/\r?\n/).map((line) => line.trim()).filter(Boolean),
      image: str(raw.shop_story_image) || null,
    },
    chrome: {
      topbarText: str(raw.shop_topbar_text),
      hotlineHours: str(raw.shop_hotline_hours),
      logoSubtitle: str(raw.shop_logo_subtitle),
      // Absent key = the default list; an emptied field = no payment chips.
      paymentMethods: (raw.shop_payment_methods == null ? 'bKash,Nagad,Rocket,VISA,COD' : str(raw.shop_payment_methods))
        .split(',')
        .map((method) => method.trim())
        .filter(Boolean),
      tradeLicense: str(raw.shop_trade_license),
    },
    shipping: {
      cost: amount(raw.shipping_cost),
      freeAbove: amount(raw.free_shipping_above),
    },
    checkout: {
      fullEnabled: bool(raw.full_checkout_enabled, true),
      banglaEnabled: bool(raw.checkout_bangla_enabled, false),
      defaultLanguage: pick(raw.checkout_default_language, ['en', 'bn'], 'en'),
    },
    policy: {
      returnDays: int(raw.policy_return_days, 30, 0, 365),
      refundDays: int(raw.policy_refund_days, 7, 0, 90),
      returnShipping: pick(raw.policy_return_shipping, ['customer', 'store'], 'customer'),
      processingMinDays: int(raw.policy_processing_min_days, 1, 0, 30),
      processingMaxDays: int(raw.policy_processing_max_days, 3, 0, 60),
      responseHours: int(raw.policy_response_hours, 24, 1, 168),
      lastUpdated: str(raw.policy_last_updated),
    },
    social: {
      facebook: str(raw.facebook),
      instagram: str(raw.instagram),
      twitter: str(raw.twitter),
      youtube: str(raw.youtube),
      tiktok: str(raw.tiktok),
      whatsapp: str(raw.whatsapp),
    },
    seo: {
      defaultDescription: str(raw.seo_default_description),
      homeDescription: str(raw.seo_home_description),
      ogImage: str(raw.seo_og_image_path) || null,
    },
    scroller: {
      enabled: bool(raw.scroller_enabled),
      text: str(raw.scroller_text),
      showTop: bool(raw.scroller_show_top, true),
      showCheckout: bool(raw.scroller_show_checkout),
      showQuickCheckout: bool(raw.scroller_show_quick_checkout),
      showLanding: bool(raw.scroller_show_landing),
    },
    analytics: {
      ga4: { enabled: bool(raw.ga4_enabled, true), id: str(raw.ga4_measurement_id) },
      facebookPixel: { enabled: bool(raw.facebook_pixel_enabled, true), id: str(raw.facebook_pixel_id) },
      tiktokPixel: { enabled: bool(raw.tiktok_pixel_enabled, true), id: str(raw.tiktok_pixel_id) },
    },
  };
}

/** Last successful public settings, so a returning visitor sees the store (name, logo, look) instantly. */
export function readCachedSettings() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function writeCachedSettings(raw) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(raw));
  } catch {
    /* private mode or storage full: caching is optional */
  }
}