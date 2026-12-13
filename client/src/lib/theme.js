const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900];

const scale = (colors) => Object.fromEntries(SHADES.map((shade, index) => [shade, colors[index]]));

/** Admin accent palettes. Applied to the --color-primary-* CSS variables at runtime. */
export const PALETTES = {
  indigo: scale(['#eef2ff', '#e0e7ff', '#c7d2fe', '#a5b4fc', '#818cf8', '#6366f1', '#4f46e5', '#4338ca', '#3730a3', '#312e81']),
  blue: scale(['#eff6ff', '#dbeafe', '#bfdbfe', '#93c5fd', '#60a5fa', '#3b82f6', '#2563eb', '#1d4ed8', '#1e40af', '#1e3a8a']),
  orange: scale(['#fff7ed', '#ffedd5', '#fed7aa', '#fdba74', '#fb923c', '#f97316', '#ea580c', '#c2410c', '#9a3412', '#7c2d12']),
  green: scale(['#ecfdf5', '#d1fae5', '#a7f3d0', '#6ee7b7', '#34d399', '#10b981', '#059669', '#047857', '#065f46', '#064e3b']),
  red: scale(['#fff1f2', '#ffe4e6', '#fecdd3', '#fda4af', '#fb7185', '#f43f5e', '#e11d48', '#be123c', '#9f1239', '#881337']),
  likey: scale(['#f5faeb', '#e8f3d1', '#d1e8a6', '#b2d975', '#95c94f', '#7bbc3a', '#5f9a2b', '#497824', '#3b5f21', '#324f1f']),
  violet: scale(['#f5f3ff', '#ede9fe', '#ddd6fe', '#c4b5fd', '#a78bfa', '#8b5cf6', '#7c3aed', '#6d28d9', '#5b21b6', '#4c1d95']),
  ocean: scale(['#f0f9ff', '#e0f2fe', '#bae6fd', '#7dd3fc', '#38bdf8', '#0ea5e9', '#0284c7', '#0369a1', '#075985', '#0c4a6e']),
};

/**
 * Selectable store themes. One choice styles both this admin and the storefront
 * (the `store_theme` setting). `palette` is the admin accent used for themes that are
 * not a plain brand colour; it follows the accent hue that theme uses on the storefront
 * (storefront/src/lib/themes.js, THEME_PRESETS), so keep the two in step.
 */
export const THEMES = [
  { id: 'indigo', label: 'Indigo', kind: 'color', swatch: PALETTES.indigo[600] },
  { id: 'blue', label: 'Blue', kind: 'color', swatch: PALETTES.blue[600] },
  { id: 'orange', label: 'Orange', kind: 'color', swatch: PALETTES.orange[500] },
  { id: 'green', label: 'Green', kind: 'color', swatch: PALETTES.green[600] },
  { id: 'red', label: 'Red', kind: 'color', swatch: PALETTES.red[600] },
  { id: 'likey', label: 'Likey', kind: 'color', swatch: PALETTES.likey[500] },
  {
    id: 'caravan',
    label: 'Ocean Caravan',
    kind: 'premium',
    palette: 'blue',
    swatch: 'linear-gradient(135deg,#7dd3fc,#2563eb 55%,#f97316)',
  },
  {
    id: 'glass',
    label: 'Glass',
    kind: 'premium',
    palette: 'violet',
    swatch: 'linear-gradient(135deg,#e879f9,#8b5cf6 50%,#22d3ee)',
  },
  {
    id: 'ocean',
    label: 'Ocean Glass',
    kind: 'premium',
    palette: 'ocean',
    swatch: 'linear-gradient(135deg,#7dd3fc,#0284c7 55%,#1e3a8a)',
  },
];

export const DEFAULT_THEME = 'indigo';

/** Recolours the whole admin by overriding the primary colour variables. */
export function applyTheme(themeId) {
  const theme = THEMES.find((item) => item.id === themeId) ?? THEMES[0];
  const palette = PALETTES[theme.palette ?? theme.id] ?? PALETTES.indigo;
  const root = document.documentElement;

  for (const shade of SHADES) root.style.setProperty(`--color-primary-${shade}`, palette[shade]);
}