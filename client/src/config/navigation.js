import {
  ClipboardCheck,
  Landmark,
  PhoneMissed,
  LayoutDashboard,
  ChartNoAxesCombined,
  Megaphone,
  MessagesSquare,
  Package,
  Settings,
  ShoppingCart,
  Tags,
  Truck,
  Users,
  Wallet,
} from 'lucide-react';

/**
 * Sidebar structure, ported from resources/views/components/layouts/admin.blade.php.
 * `can` is the permission that makes an entry visible (omit = always visible).
 * `end: true` makes the active-state match exact (needed where a sibling path starts with it).
 */
export const NAV = [
  { type: 'heading', label: 'Main' },
  { type: 'link', to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, can: 'dashboard.view' },
  { type: 'link', to: '/analytics', label: 'Analytics', icon: ChartNoAxesCombined, can: 'dashboard.view' },
  { type: 'link', to: '/orders', label: 'Orders', icon: ShoppingCart, can: 'orders.view' },
  { type: 'link', to: '/order-confirmations', label: 'Order Confirmations', icon: ClipboardCheck, can: 'orders.confirmations' },
  { type: 'link', to: '/incomplete-orders', label: 'Incomplete Orders', icon: PhoneMissed, can: 'orders.view' },
  { type: 'link', to: '/products', label: 'Products', icon: Package, can: 'products.view' },
  { type: 'link', to: '/customers', label: 'Customers', icon: Users, can: 'customers.view' },
  { type: 'link', to: '/chat', label: 'Team Chat', icon: MessagesSquare, can: 'chat.view' },

  { type: 'heading', label: 'Manage' },
  {
    type: 'group',
    label: 'Catalog & Operations',
    icon: Tags,
    items: [
      { to: '/categories', label: 'Categories', can: 'categories.view' },
      { to: '/reviews', label: 'Product Reviews', can: 'product-reviews.view' },
      { to: '/faq-library', label: 'FAQ Library', can: 'dashboard.view' },
      { to: '/shipping-zones', label: 'Shipping Zones', can: 'shipping-zone.view' },
    ],
  },
  {
    type: 'group',
    label: 'Marketing',
    icon: Megaphone,
    items: [
      { to: '/coupons', label: 'Coupons', can: 'coupons.view' },
      { to: '/banners', label: 'Sliders & Banners', can: 'banners.view' },
      { to: '/finance/campaigns', label: 'Campaigns', can: 'finance_marketing.view' },
      { to: '/finance/ad-spend', label: 'Ad Spend', can: 'finance_marketing.view' },
      { to: '/facebook-events', label: 'Tracking Events', can: 'dashboard.view' },
    ],
  },
  {
    type: 'group',
    label: 'Store Financials',
    icon: Wallet,
    items: [
      { to: '/finance', label: 'Overview', can: 'finance_dashboard.view', end: true },
      { to: '/finance/ledger', label: 'Ledger', can: 'finance_ledger.view' },
      { to: '/finance/accounts', label: 'Accounts', can: 'finance_accounts.view' },
      { to: '/finance/expenses', label: 'Expenses', can: 'finance_expenses.view' },
      { to: '/finance/recurring', label: 'Recurring Exp.', can: 'finance_recurring.view' },
      { to: '/finance/transfers', label: 'Transfers', can: 'finance_transfers.view' },
      { to: '/finance/purchases', label: 'Purchases', can: 'finance_purchases.view' },
      { to: '/finance/vendors', label: 'Vendors', can: 'finance_vendors.view' },
      { to: '/finance/categories', label: 'Categories', can: 'finance_categories.view' },
      { to: '/finance/periods', label: 'Periods', can: 'finance_periods.view' },
    ],
  },
  {
    type: 'group',
    label: 'Inventory & Logistics',
    icon: Truck,
    items: [
      { to: '/finance/inventory', label: 'Inventory', can: 'finance_inventory.view' },
      { to: '/finance/stock-movements', label: 'Stock Movements', can: 'finance_inventory.view' },
      { to: '/finance/settlements', label: 'Courier Settlements', can: 'finance_settlements.view' },
      { to: '/finance/returns', label: 'Returns', can: 'finance_returns.view' },
      { to: '/stock-incidents', label: 'Stock Incidents', can: 'stock-incidents.view' },
    ],
  },
  {
    type: 'group',
    label: 'Owners & Investments',
    icon: Landmark,
    items: [
      { to: '/finance/owners', label: 'Owners', can: 'finance_owners.view' },
      { to: '/finance/profit-rules', label: 'Profit Rules', can: 'finance_profit_rules.view' },
      { to: '/finance/distributions', label: 'Distributions', can: 'finance_distributions.view' },
      { to: '/finance/withdrawals', label: 'Withdrawals', can: 'finance_withdrawals.view' },
      { to: '/finance/investors', label: 'Investors', can: 'finance_investors.view' },
      { to: '/finance/product-investments', label: 'Product Investments', can: 'finance_investments.view' },
      { to: '/finance/investor-distributions', label: 'Inv. Distributions', can: 'finance_investor_distributions.view' },
      { to: '/finance/investor-withdrawals', label: 'Inv. Withdrawals', can: 'finance_investor_withdrawals.view' },
    ],
  },
  {
    type: 'group',
    label: 'Administration & Sec.',
    icon: Settings,
    items: [
      { to: '/settings', label: 'General Settings', can: 'settings.view' },
      { to: '/finance/settings', label: 'Finance Settings', can: 'finance_settings.view' },
      { to: '/staff', label: 'Staff & Roles', can: 'settings.view' },
      { to: '/roles', label: 'Roles & Permissions', can: 'roles.view' },
      { to: '/fraud-lists', label: 'Fraud Lists', can: 'settings.view' },
      { to: '/login-attempts', label: 'Login Attempts', can: 'settings.view' },
      { to: '/activity-log', label: 'Activity Log', can: 'settings.view' },
    ],
  },
];

/** Pages reachable from the dashboard shortcuts that are not in the sidebar. */
const EXTRA_ROUTES = [
  { to: '/products/new', label: 'Add Product', can: 'products.create' },
  { to: '/orders/new', label: 'Create Order', can: 'orders.edit' },
  { to: '/analytics', label: 'Analytics', can: 'dashboard.view' },
];

const navRoutes = NAV.flatMap((entry) => {
  if (entry.type === 'link') return [entry];
  if (entry.type === 'group') return entry.items;
  return [];
});

/** Every routable admin page: [{ to, label, can }]. */
export const ALL_ROUTES = [...navRoutes, ...EXTRA_ROUTES].filter(
  (route, index, list) => list.findIndex((other) => other.to === route.to) === index
);

/** The sidebar for one user: hides what they cannot open, and headings left with nothing under them. */
export function getVisibleNav(can) {
  const visible = [];

  for (const entry of NAV) {
    if (entry.type === 'heading') {
      visible.push(entry);
    } else if (entry.type === 'link') {
      if (!entry.can || can(entry.can)) visible.push(entry);
    } else {
      const items = entry.items.filter((item) => !item.can || can(item.can));
      if (items.length > 0) visible.push({ ...entry, items });
    }
  }

  return visible.filter((entry, index) => entry.type !== 'heading' || (visible[index + 1] && visible[index + 1].type !== 'heading'));
}

/** First sidebar page this user may open (where "/" sends them). */
export function findFirstAllowedPath(can) {
  return navRoutes.find((route) => !route.can || can(route.can))?.to ?? null;
}

/** Title for the current URL (longest matching route wins). */
export function getPageTitle(pathname) {
  const match = ALL_ROUTES.filter((route) => pathname === route.to || pathname.startsWith(`${route.to}/`)).sort(
    (a, b) => b.to.length - a.to.length
  )[0];

  return match?.label ?? 'Admin';
}