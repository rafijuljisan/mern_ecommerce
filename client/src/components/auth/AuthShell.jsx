import { BarChart3, ShieldCheck, ShoppingBag } from 'lucide-react';
import BrandMark from '@/components/BrandMark';
import { APP_NAME } from '@/config/app';

const FEATURES = [
  {
    icon: ShoppingBag,
    title: 'Every order in one queue',
    text: 'Confirm, ship and track orders with courier sync built in.',
  },
  {
    icon: BarChart3,
    title: 'Live sales insight',
    text: 'Daily, weekly and monthly numbers, always in Dhaka time.',
  },
  {
    icon: ShieldCheck,
    title: 'Fraud-aware by default',
    text: 'Spot risky customers before a parcel leaves the warehouse.',
  },
];

const GRID_STYLE = {
  backgroundImage:
    'linear-gradient(to right, rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.05) 1px, transparent 1px)',
  backgroundSize: '44px 44px',
};

export default function AuthShell({ title, subtitle, footer, children }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel (desktop only) */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-slate-950 p-12 text-white lg:flex">
        <div className="absolute inset-0" style={GRID_STYLE} aria-hidden="true" />
        <div className="absolute -left-24 -top-24 size-96 rounded-full bg-primary-600/40 blur-3xl" aria-hidden="true" />
        <div className="absolute -bottom-32 -right-16 size-[28rem] rounded-full bg-primary-400/20 blur-3xl" aria-hidden="true" />

        <BrandMark tone="dark" className="relative" />

        <div className="relative max-w-md">
          <h2 className="text-4xl font-bold leading-tight tracking-tight">
            Run your store
            <br />
            from one clean dashboard.
          </h2>
          <p className="mt-4 text-base text-slate-400">
            Orders, products, customers and finance, with role-based access for your whole team.
          </p>

          <ul className="mt-10 space-y-6">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/10">
                  <Icon className="size-5 text-primary-300" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-white">{title}</p>
                  <p className="mt-0.5 text-sm text-slate-400">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-slate-500">
          © {new Date().getFullYear()} {APP_NAME}. All rights reserved.
        </p>
      </aside>

      {/* Form panel */}
      <main className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-md">
          <BrandMark className="mb-8 lg:hidden" />

          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>}

          <div className="mt-8">{children}</div>

          {footer && <div className="mt-8 text-center text-sm text-slate-600">{footer}</div>}
        </div>
      </main>
    </div>
  );
}