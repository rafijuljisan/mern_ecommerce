import router from '../routes/index.js';

/**
 * Lists every /admin and /v1 route that has no requirePermission() guard.
 *   npm run permissions:audit             unguarded routes only
 *   npm run permissions:audit -- --all    every route with the permissions it needs
 * Exits with code 1 when an unexpected unguarded route exists, so it can run in CI.
 */

// Routes that are open to any signed-in admin on purpose (same as Laravel).
const INTENTIONAL = [
  /^POST \/v1\/login/,
  /^POST \/v1\/logout$/,
  /^GET \/v1\/me$/,
  /^[A-Z]+ \/v1\/notifications/,
  /^(POST|DELETE) \/v1\/device-tokens$/,
];

const SCOPED = /^\/(admin|v1)(\/|$)/;

function mountPath(layer) {
  if (layer.regexp?.fast_slash) return '';

  const match = layer.regexp?.source.match(/^\^\\\/(.+?)\\\/\?\(\?=\\\/\|\$\)$/);
  return match ? `/${match[1].replace(/\\\//g, '/')}` : '/<unknown>';
}

function walk(stack, prefix, inheritedGuard, inheritedPermissions, out) {
  let guarded = inheritedGuard;
  let permissions = inheritedPermissions;

  for (const layer of stack) {
    if (layer.route) {
      const own = layer.route.stack.map((l) => l.handle).filter((handle) => handle.isPermissionGuard);
      const routePermissions = [...permissions, ...own.flatMap((handle) => handle.permissions)];

      for (const method of Object.keys(layer.route.methods)) {
        out.push({
          method: method.toUpperCase(),
          path: `${prefix}${layer.route.path === '/' ? '' : layer.route.path}` || '/',
          guarded: guarded || own.length > 0,
          permissions: routePermissions,
        });
      }
    } else if (layer.handle?.isPermissionGuard) {
      guarded = true;
      permissions = [...permissions, ...layer.handle.permissions];
    } else if (Array.isArray(layer.handle?.stack)) {
      walk(layer.handle.stack, prefix + mountPath(layer), guarded, permissions, out);
    }
  }
}

const routes = [];
walk(router.stack, '/api', false, [], routes);

const scoped = routes
  .map((route) => ({ ...route, path: route.path.replace(/^\/api/, '') }))
  .filter((route) => SCOPED.test(route.path));

const unguarded = scoped.filter((route) => !route.guarded && !INTENTIONAL.some((rx) => rx.test(`${route.method} ${route.path}`)));

if (process.argv.includes('--all')) {
  for (const route of scoped) {
    const needs = route.guarded ? route.permissions.join(' | ') : 'NONE';
    console.log(`${route.method.padEnd(7)} ${route.path.padEnd(52)} ${needs}`);
  }
  console.log('');
}

if (unguarded.length === 0) {
  console.log(`OK: all ${scoped.length} admin / v1 routes are guarded (or intentionally open).`);
  process.exit(0);
}

console.log(`${unguarded.length} route(s) without a permission guard:\n`);
for (const route of unguarded) console.log(`  ${route.method.padEnd(7)} ${route.path}`);
console.log('\nAdd requirePermission(...) to them, or list them in INTENTIONAL if they should stay open.');
process.exit(1);