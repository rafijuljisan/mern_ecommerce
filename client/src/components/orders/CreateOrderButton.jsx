import { Copy, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';

const BASE =
  'inline-flex h-8 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2';

/** "Create order", or "Duplicate" when reorderFrom (an order id) is given. Renders nothing without orders.edit. */
export default function CreateOrderButton({ reorderFrom = null }) {
  const { can } = useAuth();
  if (!can('orders.edit')) return null;

  if (reorderFrom) {
    return (
      <Link to={`/orders/new?reorder=${reorderFrom}`} className={cn(BASE, 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50')}>
        <Copy className="size-4" aria-hidden="true" />
        Duplicate
      </Link>
    );
  }

  return (
    <Link to="/orders/new" className={cn(BASE, 'bg-primary-600 text-white shadow-sm hover:bg-primary-700')}>
      <Plus className="size-4" aria-hidden="true" />
      Create order
    </Link>
  );
}