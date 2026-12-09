import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';

/** Allowed attachment types (the order is the order Laravel's error message lists them in). */
export const ALLOWED_TYPES = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  csv: 'text/csv',
  txt: 'text/plain',
  zip: 'application/zip',
};
export const IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
export const MAX_FILES = 5;
export const MAX_FILE_KB = 10240;

const has = (buffer, signature, offset = 0) =>
  buffer.length >= offset + signature.length && buffer.subarray(offset, offset + signature.length).equals(Buffer.from(signature));
const JPEG = (b) => has(b, [0xff, 0xd8, 0xff]);
const ZIP = (b) => has(b, [0x50, 0x4b, 0x03, 0x04]) || has(b, [0x50, 0x4b, 0x05, 0x06]);
const OLE = (b) => has(b, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);

/** Laravel's `mimes:` rule looks at the file CONTENT. Without libmagic, the binary types are checked by their signature. */
const SIGNATURES = {
  jpg: JPEG,
  jpeg: JPEG,
  png: (b) => has(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  gif: (b) => has(b, [0x47, 0x49, 0x46, 0x38]),
  webp: (b) => has(b, [0x52, 0x49, 0x46, 0x46]) && has(b, [0x57, 0x45, 0x42, 0x50], 8),
  pdf: (b) => b.subarray(0, 1024).includes('%PDF'),
  doc: OLE,
  xls: OLE,
  docx: ZIP,
  xlsx: ZIP,
  zip: ZIP,
};

export const TYPE_ERROR = `The attachment field must be a file of type: ${Object.keys(ALLOWED_TYPES).join(', ')}.`;
export const SIZE_ERROR = `The attachment field must not be greater than ${MAX_FILE_KB} kilobytes.`;

/** busboy hands UTF-8 file names over as latin1; undo that when it is clearly what happened. */
function fixName(raw) {
  const name = String(raw ?? '');
  if ([...name].some((c) => c.charCodeAt(0) > 255)) return name;
  const decoded = Buffer.from(name, 'latin1').toString('utf8');
  return decoded.includes('\uFFFD') ? name : decoded;
}

/** @returns {{ error: string } | { name, ext, mime, size, buffer }} */
export function validateUpload(file) {
  const name = Array.from(path.basename(fixName(file.originalname))).slice(0, 200).join('');
  const ext = path.extname(name).slice(1).toLowerCase();
  if (!ALLOWED_TYPES[ext]) return { error: TYPE_ERROR };
  if (SIGNATURES[ext] && !SIGNATURES[ext](file.buffer)) return { error: TYPE_ERROR };
  return { name: name || `file.${ext}`, ext, mime: ALLOWED_TYPES[ext], size: file.size, buffer: file.buffer };
}

/* ----------------------------------- disk ----------------------------------- */

const root = () => path.resolve(env.CHAT_STORAGE_DIR);

/** Absolute path of a stored attachment, or null when the stored path would escape the storage folder. */
export function resolveChatPath(relative) {
  const base = root();
  const absolute = path.resolve(base, String(relative));
  return absolute.startsWith(base + path.sep) ? absolute : null;
}

/** @returns {Promise<string>} the relative path to store in the database */
export async function saveChatFile(conversationId, buffer, ext) {
  const relative = `chat/${conversationId}/${crypto.randomBytes(20).toString('hex')}.${ext}`;
  const absolute = resolveChatPath(relative);
  await fs.mkdir(path.dirname(absolute), { recursive: true });
  await fs.writeFile(absolute, buffer, { flag: 'wx' });
  return relative;
}

export async function deleteChatFiles(relativePaths) {
  await Promise.all(
    relativePaths.map(async (relative) => {
      const absolute = resolveChatPath(relative);
      if (absolute) await fs.rm(absolute, { force: true }).catch(() => {});
    })
  );
}

export const fileExists = (absolute) =>
  fs
    .stat(absolute)
    .then((stat) => stat.isFile())
    .catch(() => false);

/** Content-Disposition with a safe ASCII fallback plus the real (UTF-8) name. */
export function contentDisposition(type, filename) {
  const fallback = String(filename).replace(/[^\x20-\x7e]|["\\]/g, '_');
  const encoded = encodeURIComponent(filename).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return `${type}; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}