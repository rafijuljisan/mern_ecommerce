/**
 * Permission names, ported 1:1 from Laravel's config/permissions.php and
 * config/finance_permissions.php. Every entry becomes "{module}.{action}",
 * e.g. orders.view or finance_accounts.archive.
 *
 * Stored as plain strings on Role.permissions / User.permissions.
 */
export const PERMISSION_MODULES = {
  dashboard: ['view', 'sales', 'orders', 'products', 'customers', 'visitors'],
  products: ['view', 'create', 'edit', 'delete'],
  categories: ['view', 'create', 'edit', 'delete'],
  orders: ['view', 'edit', 'delete', 'notes', 'confirmations'],
  customers: ['view', 'edit', 'delete'],
  coupons: ['view', 'create', 'edit', 'delete'],
  banners: ['view', 'create', 'edit', 'delete'],
  settings: ['view', 'edit'],
  roles: ['view', 'create', 'edit', 'delete'],
  'product-reviews': ['view', 'edit', 'delete'],
  'shipping-zone': ['view', 'create', 'edit', 'delete'],
  chat: ['view', 'send', 'start-direct', 'create-group', 'manage-groups'],
  'stock-incidents': ['view', 'create', 'claim', 'reverse'],
};

export const FINANCE_PERMISSION_MODULES = {
  finance_dashboard: ['view'],
  finance_accounts: ['view', 'create', 'edit', 'archive'],
  finance_categories: ['view', 'create', 'edit', 'archive'],
  finance_periods: ['view', 'create', 'close', 'reopen'],
  finance_ledger: ['view', 'adjust', 'reverse'],
  finance_settings: ['view', 'edit'],
  finance_sensitive: ['view_cost', 'view_profit'],
  finance_expenses: ['view', 'create', 'edit', 'approve', 'void'],
  finance_vendors: ['view', 'create', 'edit', 'archive'],
  finance_transfers: ['view', 'create', 'reverse'],
  finance_recurring: ['view', 'create', 'edit'],
  finance_purchases: ['view', 'create', 'pay', 'void'],
  finance_inventory: ['view', 'adjust', 'manage_bundles'],
  finance_settlements: ['view', 'create', 'reverse'],
  finance_returns: ['view', 'process'],
  finance_marketing: ['view', 'create', 'allocate', 'reverse', 'manage_platforms'],
  finance_owners: ['view', 'create', 'edit', 'archive'],
  finance_ownership: ['view', 'edit'],
  finance_profit_rules: ['view', 'edit'],
  finance_distributions: ['view', 'create', 'reverse'],
  finance_withdrawals: ['view', 'create', 'reverse'],
  finance_investors: ['view', 'create', 'edit', 'archive'],
  finance_investments: ['view', 'manage'],
  finance_investment_rules: ['view', 'edit'],
  finance_investor_distributions: ['view', 'create', 'reverse'],
  finance_investor_withdrawals: ['view', 'create', 'reverse'],
};

const expand = (modules) =>
  Object.fromEntries(
    Object.entries(modules).map(([module, actions]) => [module, actions.map((a) => `${module}.${a}`)])
  );

export const PERMISSION_GROUPS = { ...expand(PERMISSION_MODULES), ...expand(FINANCE_PERMISSION_MODULES) };

export const ALL_PERMISSIONS = Object.values(PERMISSION_GROUPS).flat();

export const SUPER_ADMIN_ROLE_SLUG = 'super-admin';

/** Built-in roles: their names cannot change and they cannot be deleted (Laravel Role::isSystem()). */
export const SYSTEM_ROLE_SLUGS = ['super-admin', 'manager', 'staff'];
