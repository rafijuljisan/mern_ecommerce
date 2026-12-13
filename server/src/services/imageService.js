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
