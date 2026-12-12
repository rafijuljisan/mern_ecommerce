/**
 * Storefront look registry.
 *
 * The VALUES (colours, radii, fonts) live in src/index.css and are selected through data attributes on <html>:
 *   data-skin    classic | glass | caravan     (surface style + layout family)
 *   data-mode    light | dark
 *   data-accent  one of ACCENT_IDS, or "custom" (hex written to --sf-accent-base at runtime)
 *   data-font    one of FONTS
 *   data-radius  sharp | soft | round
 *
 * This file only lists the valid ids and what each store theme (the `store_theme` setting) starts from.
 * Keep the ids below in sync with the selectors in index.css.
 */

export const DEFAULT_THEME_ID = 'indigo';

export const ACCENT_IDS = ['indigo', 'blue', 'ocean', 'violet', 'orange', 'green', 'red', 'likey', 'gold', 'noir'];

/** Setting values: "preset" means "use whatever the selected theme starts with". */
export const MODES = ['preset', 'light', 'dark', 'auto'];
export const RADII = ['sharp', 'soft', 'round'];

export const FONTS = {
  manrope: {
    label: 'Manrope',
    href: 'https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&display=swap',
  },
  jakarta: {
    label: 'Plus Jakarta Sans',
    href: 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap',
  },
  dmsans: {
    label: 'DM Sans',
    href: 'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap',
  },
  editorial: {
    label: 'Editorial (Fraunces + Manrope)',
    href: 'https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700&family=Fraunces:opsz,wght@9..144,500..700&display=swap',
  },
};

const colorTheme = (id, label) => ({
  id,
  label,
  skin: 'classic',
  mode: 'light',
  accent: id,
  font: 'manrope',
  radius: 'soft',
});

/** Same ids as the admin ThemePicker (client/src/lib/theme.js). */
export const THEME_PRESETS = {
  indigo: colorTheme('indigo', 'Indigo'),
  blue: colorTheme('blue', 'Blue'),
  orange: colorTheme('orange', 'Orange'),
  green: colorTheme('green', 'Green'),
  red: colorTheme('red', 'Red'),
  likey: colorTheme('likey', 'Likey'),
  caravan: { id: 'caravan', label: 'Ocean Caravan', skin: 'caravan', mode: 'light', accent: 'blue', font: 'jakarta', radius: 'round' },
  glass: { id: 'glass', label: 'Glass', skin: 'glass', mode: 'dark', accent: 'violet', font: 'manrope', radius: 'round' },
  ocean: { id: 'ocean', label: 'Ocean Glass', skin: 'glass', mode: 'light', accent: 'ocean', font: 'jakarta', radius: 'round' },
};