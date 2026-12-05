import { env } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { ALL_PERMISSIONS, SUPER_ADMIN_ROLE_SLUG } from '../config/permissions.js';
import { Role } from '../models/Role.js';
import { User } from '../models/User.js';
import { ensureSetting } from '../services/settingsService.js';

async function run() {
  await connectDB();

  const role = await Role.findOneAndUpdate(
    { slug: SUPER_ADMIN_ROLE_SLUG },
    {
      $set: {
        name: 'Super Admin',
        description: 'Full access to everything',
        permissions: ALL_PERMISSIONS,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  console.log(`Role ready: ${role.slug} (${role.permissions.length} permissions)`);

  // Defaults are only created when missing, so values edited in the admin are never overwritten.
  await ensureSetting('order_prefix', 'ORD', false);
  await ensureSetting('site_name', 'LikeyShop', true);
  await ensureSetting('currency_symbol', '৳', true);
  console.log('Default settings ready');

  if (!env.SEED_ADMIN_EMAIL || !env.SEED_ADMIN_PASSWORD) {
    console.log('SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD not set — skipping admin user.');
  } else {
    const email = env.SEED_ADMIN_EMAIL.toLowerCase();
    const existing = await User.findOne({ email });

    if (existing) {
      existing.isAdmin = true;
      existing.role = role._id;
      await existing.save();
      console.log(`Existing user promoted to super admin: ${email}`);
    } else {
      await User.create({
        name: env.SEED_ADMIN_NAME,
        email,
        password: env.SEED_ADMIN_PASSWORD,
        isAdmin: true,
        role: role._id,
        emailVerifiedAt: new Date(),
      });
      console.log(`Super admin created: ${email}`);
    }
  }

  await disconnectDB();
}

run().catch(async (err) => {
  console.error('Seed failed:', err);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
