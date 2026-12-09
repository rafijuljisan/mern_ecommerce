import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * HTML -> PDF through system Chromium (puppeteer-core). Chromium shapes Bengali conjuncts and
 * vowel signs correctly. The Bengali font is embedded from a file so the PDF never depends on
 * fonts installed on the server. Copy Laravel's resources/fonts/notosansbengali/*.ttf to
 * server/assets/fonts/notosansbengali/.
 */
export const FONT_STACK = "'NotoSansBengali', 'Noto Sans Bengali', 'Noto Sans', 'DejaVu Sans', sans-serif";

const FONT_DIR = path.resolve('assets', 'fonts', 'notosansbengali');
let fontCss = null;

/** @font-face rules with the font files inlined as base64 (empty when the files are missing). */
export function fontFaceCss() {
  if (fontCss !== null) return fontCss;

  const faces = [
    ['NotoSansBengali-Regular.ttf', 400],
    ['NotoSansBengali-Bold.ttf', 700],
  ].flatMap(([file, weight]) => {
    try {
      const data = fs.readFileSync(path.join(FONT_DIR, file)).toString('base64');
      return [`@font-face { font-family: 'NotoSansBengali'; font-weight: ${weight}; src: url(data:font/ttf;base64,${data}) format('truetype'); }`];
    } catch {
      return [];
    }
  });

  if (!faces.length) console.warn(`Bengali PDF font missing in ${FONT_DIR}: Bangla text and the ৳ sign may not render.`);
  fontCss = faces.join('\n');
  return fontCss;
}

export const esc = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

let browserPromise = null;

async function getBrowser() {
  if (browserPromise) {
    const existing = await browserPromise.catch(() => null);
    if (existing?.connected) return existing;
    browserPromise = null;
  }

  browserPromise = puppeteer.launch({
    executablePath: env.CHROMIUM_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
  });

  try {
    const browser = await browserPromise;
    process.once('exit', () => browser.process()?.kill());
    return browser;
  } catch (err) {
    browserPromise = null;
    throw err;
  }
}

/** Renders an HTML string to a PDF Buffer. `options` are page.pdf() options. */
export async function htmlToPdf(html, options = {}) {
  let browser;
  try {
    browser = await getBrowser();
  } catch (err) {
    console.error(`PDF engine could not start (CHROMIUM_PATH=${env.CHROMIUM_PATH}):`, err.message);
    throw new ApiError(503, 'The PDF engine is not available on this server.');
  }

  const page = await browser.newPage();
  try {
    await page.setContent(html, { waitUntil: 'load', timeout: 30_000 });
    // The embedded Bengali font must be decoded before printing, or the first PDF can fall back to another font.
    await page.evaluate(() => document.fonts.ready);
    return Buffer.from(await page.pdf({ printBackground: true, ...options }));
  } finally {
    await page.close().catch(() => {});
  }
}