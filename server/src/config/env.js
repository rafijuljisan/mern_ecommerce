import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGO_URI: z.string().min(1, 'MONGO_URI is required'),
  CLIENT_URLS: z.string().default('http://localhost:3000,http://localhost:5173'),
  STOREFRONT_URL: z.string().url().default('http://localhost:3000'),
  ASSET_BASE_URL: z.string().url().default('http://localhost:5000'),
  UPLOAD_DIR: z.string().default('uploads'),
  MAX_UPLOAD_MB: z.coerce.number().positive().default(8),
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  JWT_ACCESS_EXPIRES: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_DAYS: z.coerce.number().int().positive().default(30),
  MAX_LOGIN_ATTEMPTS: z.coerce.number().int().positive().default(5),
  LOCK_MINUTES: z.coerce.number().int().positive().default(15),
  SEED_ADMIN_NAME: z.string().default('Super Admin'),
  SEED_ADMIN_EMAIL: z.string().email().optional(),
  SEED_ADMIN_PASSWORD: z.string().min(8).optional(),
  // Invoice + shipping-label PDFs (puppeteer-core drives this browser)
  CHROMIUM_PATH: z.string().default('/usr/bin/chromium'),
  // Carrybee merchant-dashboard login, used for customer delivery history (not the booking API keys)
  CARRYBEE_PHONE: z.string().default(''),
  CARRYBEE_PASSWORD: z.string().default(''),
  // Firebase service-account JSON file (FCM push for the mobile app). Empty = push off; the bell still works.
  FIREBASE_CREDENTIALS: z.string().default(''),
  // Private files (chat attachments). Laravel's `local` disk. Needs a persistent volume in Docker.
  CHAT_STORAGE_DIR: z.string().default('storage/private'),
  // Background jobs + scheduler. Set WORKER_ENABLED=false on an API-only instance.
  WORKER_ENABLED: z
    .enum(['true', 'false'])
    .default('true')
    .transform((value) => value === 'true'),
  QUEUE_CONCURRENCY: z.coerce.number().int().min(1).max(20).default(3),
  QUEUE_POLL_MS: z.coerce.number().int().min(250).default(2000),
  // Admin panel origin, used to build one-time password links (/set-password/:token).
  ADMIN_URL: z.string().url().default('http://localhost:5173'),
  PASSWORD_LINK_HOURS: z.coerce.number().int().min(1).max(720).default(72),
  // Optional SMTP. Leave SMTP_HOST empty to turn email off (links are still shown to the admin).
  SMTP_HOST: z.string().default(''),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_SECURE: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  SMTP_USER: z.string().default(''),
  SMTP_PASS: z.string().default(''),
  MAIL_FROM_ADDRESS: z.string().default(''),
  MAIL_FROM_NAME: z.string().default('LikeyShop'),
  // Two-factor authentication. TWO_FACTOR_KEY encrypts the stored secrets; set it to a long random string
  // (if empty it is derived from JWT_REFRESH_SECRET, which then must never change).
  TWO_FACTOR_KEY: z.string().default(''),
  TWO_FACTOR_ISSUER: z.string().default('LikeyShop'),
  // Customer accounts. Registering with the email of a checkout-created guest account claims it (set false to turn that off).
  CLAIM_GUEST_ACCOUNTS: z.enum(['true', 'false']).default('true').transform((value) => value === 'true'),
  // How long a customer's "forgot password" link stays valid.
  CUSTOMER_RESET_MINUTES: z.coerce.number().int().min(5).max(1440).default(60),
  // Public address of this API, used in the Google / Facebook callback URL. Empty = STOREFRONT_URL + /api.
  API_PUBLIC_URL: z.string().default(''),
  GOOGLE_CLIENT_ID: z.string().default(''),
  GOOGLE_CLIENT_SECRET: z.string().default(''),
  FACEBOOK_APP_ID: z.string().default(''),
  FACEBOOK_APP_SECRET: z.string().default(''),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:');
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

const data = parsed.data;

export const env = {
  ...data,
  isProd: data.NODE_ENV === 'production',
  clientUrls: data.CLIENT_URLS.split(',').map((u) => u.trim()).filter(Boolean),
  assetBaseUrl: data.ASSET_BASE_URL.replace(/\/+$/, ''),
  storefrontUrl: data.STOREFRONT_URL.replace(/\/+$/, ''),
  adminUrl: data.ADMIN_URL.replace(/\/+$/, ''),
  apiPublicUrl: (data.API_PUBLIC_URL || `${data.STOREFRONT_URL}/api`).replace(/\/+$/, ''),
  mailEnabled: Boolean(data.SMTP_HOST && data.MAIL_FROM_ADDRESS),
};
