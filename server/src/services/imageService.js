import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { env } from '../config/env.js';

const SIZES = { thumb: 300, md: 800, lg: 1600 };
const FOLDERS = ['products', 'categories', 'banners', 'editor', 'avatars', 'settings', 'reviews', 'misc'];
const FILE_KEY = /^[a-z]+\/[a-f0-9]{32}$/;

/**
 * Converts an uploaded image to three WebP sizes under UPLOAD_DIR/<folder>/.
 * Returns the reference ("folder/uuid") that is stored in the database.
 */
export async function saveImage(buffer, folder = 'misc') {
  const safeFolder = FOLDERS.includes(folder) ? folder : 'misc';
  const id = crypto.randomUUID().replace(/-/g, '');
  const dir = path.resolve(env.UPLOAD_DIR, safeFolder);
  await fs.mkdir(dir, { recursive: true });

  const base = sharp(buffer, { failOn: 'error' }).rotate(); // rotate() applies EXIF orientation
  let meta;
  try {
    meta = await base.metadata();
  } catch (error) {
    console.error('[imageService] sharp could not read upload:', {
      bytes: buffer?.length ?? 0,
      head: buffer ? buffer.subarray(0, 12).toString('hex') : null,
      message: error.message,
    });
    throw error;
  }

  await Promise.all(
    Object.entries(SIZES).map(([name, width]) =>
      base
        .clone()
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: 82 })
        .toFile(path.join(dir, `${id}-${name}.webp`))
    )
  );

  return { file: `${safeFolder}/${id}`, width: meta.width ?? null, height: meta.height ?? null };
}

/** Public URLs for a stored image reference. */
export function imageUrls(file) {
  if (!file) return null;
  const base = `${env.assetBaseUrl}/uploads/${file}`;
  return { thumb: `${base}-thumb.webp`, medium: `${base}-md.webp`, large: `${base}-lg.webp` };
}

/** Best-effort deletion of every size of an image. Never throws. */
export async function deleteImage(file) {
  if (!file || !FILE_KEY.test(file)) return; // also blocks path traversal
  await Promise.all(
    Object.keys(SIZES).map((name) =>
      fs.rm(path.resolve(env.UPLOAD_DIR, `${file}-${name}.webp`), { force: true }).catch(() => {})
    )
  );
}

export async function deleteImages(files = []) {
  await Promise.all([...new Set(files.filter(Boolean))].map(deleteImage));
}

/* ------------------------------------------ colour palette ------------------------------------------ */

function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return [0, 0, l];

  const s = d / (1 - Math.abs(2 * l - 1));
  let h;
  if (max === rn) h = ((gn - bn) / d) % 6;
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;

  return [(((h * 60) % 360) + 360) % 360, s, l];
}

function hslToHex(h, s, l) {
  const hue = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = l - c / 2;

  let rgb;
  if (hue < 60) rgb = [c, x, 0];
  else if (hue < 120) rgb = [x, c, 0];
  else if (hue < 180) rgb = [0, c, x];
  else if (hue < 240) rgb = [0, x, c];
  else if (hue < 300) rgb = [x, 0, c];
  else rgb = [c, 0, x];

  return `#${rgb.map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('')}`;
}

const hueGap = (a, b) => {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/**
 * Picks two background colours from a stored image (reads its thumb size).
 * Transparent pixels are ignored, so a cut-out product PNG yields the colours of the product itself.
 * Returns { primary, secondary } as hex strings, or null when the image cannot be read.
 */
export async function extractPalette(file) {
  if (!file || !FILE_KEY.test(file)) return null; // also skips legacy references we do not manage

  try {
    const { data, info } = await sharp(path.resolve(env.UPLOAD_DIR, `${file}-thumb.webp`))
      .resize({ width: 64, height: 64, fit: 'inside' })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const buckets = new Map();

    for (let i = 0; i + 3 < data.length; i += info.channels) {
      if (data[i + 3] < 200) continue;

      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const saturation = max === 0 ? 0 : (max - min) / max;
      const weight = 0.2 + saturation * 2.8; // vivid colours beat greys and near-white/black

      const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      const bucket = buckets.get(key) ?? { weight: 0, r: 0, g: 0, b: 0 };
      bucket.weight += weight;
      bucket.r += r * weight;
      bucket.g += g * weight;
      bucket.b += b * weight;
      buckets.set(key, bucket);
    }

    if (buckets.size === 0) return null;

    const ranked = [...buckets.values()]
      .map((bucket) => {
        const [h, s, l] = rgbToHsl(bucket.r / bucket.weight, bucket.g / bucket.weight, bucket.b / bucket.weight);
        return { weight: bucket.weight, h, s, l };
      })
      .sort((a, b) => b.weight - a.weight);

    const primary = ranked[0];
    const second = ranked.find(
      (color) => color.s >= 0.25 && hueGap(color.h, primary.h) >= 40 && color.weight >= primary.weight * 0.12
    );

    const tone = (color) => clamp(color.l, 0.25, 0.75);

    return {
      primary: hslToHex(primary.h, primary.s, tone(primary)),
      secondary: second
        ? hslToHex(second.h, second.s, tone(second))
        : hslToHex(primary.h + 35, primary.s, tone(primary)),
    };
  } catch (error) {
    console.error('[imageService] palette extraction failed:', error.message);
    return null;
  }
}
