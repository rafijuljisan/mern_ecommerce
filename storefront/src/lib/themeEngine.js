import { ACCENT_IDS, DEFAULT_THEME_ID, FONTS, MODES, RADII, THEME_PRESETS } from '@/lib/themes';

const LOOK_KEY = 'sf:look:v1';
const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

/* ----------------------------------------------- colour helpers ----------------------------------------------- */

/** "#ABC" / "aabbcc" => "#aabbcc"; anything else => null. */
export function normalizeHex(value) {
  const match = HEX.exec(String(value ?? '').trim());
  if (!match) return null;

  const hex = match[1].length === 3 ? [...match[1]].map((c) => c + c).join('') : match[1];
  return `#${hex.toLowerCase()}`;
}

/** Text colour (white or near-black) with the better WCAG contrast on the given background. */
export function readableOn(hex) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;

  const againstWhite = 1.05 / (luminance + 0.05);
  const againstDark = (luminance + 0.05) / 0.0617;
  return againstWhite >= againstDark ? '#ffffff' : '#1c1917';
}

/* ------------------------------------------------ resolving ------------------------------------------------ */

const prefersDark = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;

const pick = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback);

/**
 * Turns the store's appearance settings into the concrete look to apply.
 * `override` lets the design playground try other values without saving anything.
 */
export function resolveLook(appearance = {}, override = {}) {
  const input = { ...appearance, ...override };
  const preset = THEME_PRESETS[input.theme] ?? THEME_PRESETS[DEFAULT_THEME_ID];

  const modeSetting = pick(input.mode, MODES, 'preset');
  let mode = preset.mode;
  if (modeSetting === 'auto') mode = prefersDark() ? 'dark' : 'light';
  else if (modeSetting !== 'preset') mode = modeSetting;

  const accentColor = input.accent === 'custom' ? normalizeHex(input.accentColor) : null;
  const accent = accentColor ? 'custom' : pick(input.accent, ACCENT_IDS, preset.accent);

  return {
    theme: preset.id,
    skin: preset.skin,
    mode,
    modeSetting,
    accent,
    accentColor,
    font: FONTS[input.font] ? input.font : preset.font,
    radius: pick(input.radius, RADII, preset.radius),
  };
}

/* ------------------------------------------------ applying ------------------------------------------------ */

function ensureFont(fontId) {
  const font = FONTS[fontId];
  const id = `sf-font-${fontId}`;
  if (!font || document.getElementById(id)) return;

  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = font.href;
  document.head.appendChild(link);
}

function syncThemeColor(root) {
  const color = getComputedStyle(root).getPropertyValue('--sf-bg').trim();
  if (!color) return;

  let meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'theme-color';
    document.head.appendChild(meta);
  }
  meta.setAttribute('content', color);
}

function writeLookCache(look, accentBase, onAccent) {
  try {
    localStorage.setItem(
      LOOK_KEY,
      JSON.stringify({
        theme: look.theme,
        skin: look.skin,
        mode: look.mode,
        accent: look.accent,
        font: look.font,
        radius: look.radius,
        accentBase,
        onAccent,
      })
    );
  } catch {
    /* private mode: the look is simply re-applied after the settings load */
  }
}

/** Writes the look to <html>: data attributes pick the CSS tokens, a custom accent sets two variables. */
export function applyLook(look) {
  const root = document.documentElement;

  root.dataset.theme = look.theme;
  root.dataset.skin = look.skin;
  root.dataset.mode = look.mode;
  root.dataset.accent = look.accent;
  root.dataset.font = look.font;
  root.dataset.radius = look.radius;
  root.style.colorScheme = look.mode;

  let accentBase;
  let onAccent;
  if (look.accentColor) {
    accentBase = look.accentColor;
    onAccent = readableOn(look.accentColor);
    root.style.setProperty('--sf-accent-base', accentBase);
    root.style.setProperty('--sf-on-accent', onAccent);
  } else {
    root.style.removeProperty('--sf-accent-base');
    root.style.removeProperty('--sf-on-accent');
  }

  ensureFont(look.font);
  syncThemeColor(root);
  writeLookCache(look, accentBase, onAccent);
}

/** Calls `onChange` when the visitor's device switches between light and dark. Returns the cleanup function. */
export function watchColorScheme(onChange) {
  const query = window.matchMedia?.('(prefers-color-scheme: dark)');
  if (!query) return () => {};

  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}