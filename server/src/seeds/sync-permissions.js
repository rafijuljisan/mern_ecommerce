import { connectDB, disconnectDB } from '../config/db.js';
import { ALL_PERMISSIONS, SUPER_ADMIN_ROLE_SLUG } from '../config/permissions.js';
import { Role } from '../models/Role.js';
import { User } from '../models/User.js';

/**
 * Port of `php artisan permissions:sync`.
 *   npm run permissions:sync            gives the super-admin role every permission, reports unknown keys
 *   npm run permissions:sync -- --prune also removes unknown keys from all roles and users
 */
const prune = process.argv.includes('--prune');
const known = new Set(ALL_PERMISSIONS);
const unknownOf = (list = []) => list.filter((permission) => !known.has(permission));

async function run() {
  await connectDB();

  const before = await Role.findOne({ slug: SUPER_ADMIN_ROLE_SLUG }).select('permissions').lean();
  const had = new Set(before?.permissions ?? []);
  const added = ALL_PERMISSIONS.filter((permission) => !had.has(permission));

  await Role.findOneAndUpdate(
    { slug: SUPER_ADMIN_ROLE_SLUG },
    {
      $set: { permissions: ALL_PERMISSIONS },
      $setOnInsert: { name: 'Super Admin', description: 'Full access to everything' },
    },
    { upsert: true }
  );

  for (const permission of added) console.log(`  NEW ${permission}`);
  console.log(`Super admin role synced with ${ALL_PERMISSIONS.length} permissions (${added.length} new).`);

  let problems = 0;

  const roles = await Role.find().select('name slug permissions').lean();
  for (const role of roles) {
    const unknown = unknownOf(role.permissions);
    if (!unknown.length) continue;

    problems += unknown.length;
    console.log(`Role "${role.name}" has unknown permissions: ${unknown.join(', ')}`);
    if (prune) await Role.updateOne({ _id: role._id }, { $pull: { permissions: { $in: unknown } } });
  }

  const users = await User.find({ permissions: { $exists: true, $ne: [] } }).select('email permissions').lean();
  for (const user of users) {
    const unknown = unknownOf(user.permissions);
    if (!unknown.length) continue;

    problems += unknown.length;
    console.log(`User ${user.email} has unknown permissions: ${unknown.join(', ')}`);
    if (prune) await User.updateOne({ _id: user._id }, { $pull: { permissions: { $in: unknown } } });
  }

  if (problems === 0) console.log('No unknown permission keys found.');
  else if (prune) console.log(`Removed ${problems} unknown permission key(s).`);
  else console.log(`${problems} unknown key(s) found. Run with --prune to remove them.`);

  await disconnectDB();
}

run().catch(async (err) => {
  console.error('Permission sync failed:', err);
  await disconnectDB().catch(() => {});
  process.exit(1);
});