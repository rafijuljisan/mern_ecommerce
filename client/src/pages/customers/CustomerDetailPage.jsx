import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, RefreshCw, Trash2 } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CUSTOMERS_KEY, customerKey, deleteCustomer, fetchCustomer } from '@/api/customers';
import AddressBook from '@/components/customers/AddressBook';
import CustomerOrders from '@/components/customers/CustomerOrders';
import CustomerProfileForm from '@/components/customers/CustomerProfileForm';
import Alert from '@/components/ui/Alert';
import Avatar from '@/components/ui/Avatar';
import Button from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import Tag from '@/components/ui/Tag';
import { useAuth } from '@/hooks/useAuth';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useToast } from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';
import { formatDateTime, formatMoney, formatNumber, titleCase } from '@/lib/format';
import { statusStyle } from '@/lib/status';
import { cn } from '@/lib/utils';

const BREAKDOWN = [
  { key: 'delivered', label: 'Delivered', color: 'green' },
  { key: 'inProgress', label: 'In progress', color: 'blue' },
  { key: 'failed', label: 'Returned / lost', color: 'orange' },
  { key: 'cancelled', label: 'Cancelled', color: 'red' },
];

function Metric({ label, value, hint }) {
  return (
    <div className="rounded-md border border-slate-200 bg-white p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{label}</p>
      <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">{value}</p>
      {hint && <p className="mt-0.5 text-[11px] text-slate-500">{hint}</p>}
    </div>
  );
}

function OrderBreakdown({ stats }) {
  if (!stats.orders) return null;

  return (
    <div className="rounded-md border border-slate-200 bg-white p-3">
      <div className="flex h-2 overflow-hidden rounded-full bg-slate-100">
        {BREAKDOWN.map((part) =>
          stats[part.key] ? (
            <span
              key={part.key}
              className={statusStyle(part.color).bar}
              style={{ width: `${(stats[part.key] / stats.orders) * 100}%` }}
              title={`${part.label}: ${stats[part.key]}`}
            />
          ) : null
        )}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
        {BREAKDOWN.map((part) => (
          <li key={part.key} className="flex items-center gap-1.5">
            <span className={cn('size-2 rounded-full', statusStyle(part.color).bar)} aria-hidden="true" />
            {part.label} <span className="font-semibold tabular-nums text-slate-900">{stats[part.key]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function CustomerDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { can } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const query = useQuery({ queryKey: customerKey(id), queryFn: () => fetchCustomer(id), retry: false });
  const customer = query.data;

  usePageTitle(customer ? customer.name : 'Customer');

  const removal = useMutation({
    mutationFn: () => deleteCustomer(id),
    onSuccess: (result) => {
      toast.success(result.message);
      queryClient.removeQueries({ queryKey: customerKey(id) });
      queryClient.invalidateQueries({ queryKey: CUSTOMERS_KEY });
      navigate('/customers', { replace: true });
    },
    onError: (error) => {
      toast.error(parseApiError(error, 'Could not delete this customer.').message);
      setConfirmDelete(false);
    },
  });

  const backLink = (
    <Link to="/customers" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 transition hover:text-slate-900">
      <ArrowLeft className="size-4" aria-hidden="true" /> Back to customers
    </Link>
  );

  if (query.isPending) {
    return (
      <div className="space-y-4" role="status" aria-label="Loading customer">
        <div className="h-5 w-32 animate-pulse rounded bg-slate-200/70" />
        <div className="h-16 w-80 animate-pulse rounded bg-slate-200/70" />
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="h-80 animate-pulse rounded-md bg-slate-200/70 lg:col-span-2" />
          <div className="h-80 animate-pulse rounded-md bg-slate-200/70" />
        </div>
      </div>
    );
  }

  if (query.isError) {
    const { message, status } = parseApiError(query.error, 'Could not load this customer.');
    return (
      <div className="space-y-4">
        {backLink}
        {[400, 404, 422].includes(status) ? (
          <Card className="mx-auto mt-6 max-w-md p-8 text-center">
            <h1 className="text-lg font-bold text-slate-900">Customer not found</h1>
            <p className="mt-1.5 text-sm text-slate-500">The account may have been deleted, or the link is wrong.</p>
          </Card>
        ) : (
          <Alert variant="error">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>{message}</span>
              <Button variant="secondary" size="sm" onClick={() => query.refetch()}>
                Try again
              </Button>
            </div>
          </Alert>
        )}
      </div>
    );
  }

  const { stats } = customer;
  const canEdit = can('customers.edit');
  const canDelete = can('customers.delete') && !customer.isStaff && stats.orders === 0;

  return (
    <div className="space-y-4">
      {backLink}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={customer.name} src={customer.avatar} size="lg" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-2xl font-bold tracking-tight text-slate-900">{customer.name}</h1>
              {customer.isGuest && <Tag color="amber">Guest</Tag>}
              {customer.isStaff && <Tag color="purple">Staff account</Tag>}
              {customer.provider && <Tag color="blue">{titleCase(customer.provider)} login</Tag>}
              {customer.deletionRequestedAt && <Tag color="red">Deletion requested</Tag>}
            </div>
            <p className="mt-0.5 text-sm text-slate-500">
              {[customer.email ?? 'No email', customer.phone].filter(Boolean).join(' · ')} · Joined {formatDateTime(customer.createdAt)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => query.refetch()} disabled={query.isFetching} aria-label="Refresh customer">
            <RefreshCw className={cn('size-4', query.isFetching && 'animate-spin')} aria-hidden="true" />
          </Button>
          {canDelete && (
            <Button variant="danger" size="sm" onClick={() => setConfirmDelete(true)}>
              <Trash2 className="size-4" aria-hidden="true" />
              Delete
            </Button>
          )}
        </div>
      </div>

      {customer.isStaff && (
        <Alert variant="info">
          This account belongs to a staff member. Their details are managed on the <Link to="/staff" className="font-semibold underline">Staff</Link> page.
        </Alert>
      )}

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Metric
          label="Spent"
          value={formatMoney(stats.spent)}
          hint={stats.orderValue > stats.spent ? `of ${formatMoney(stats.orderValue)} ordered` : 'delivered orders'}
        />
        <Metric
          label="Orders"
          value={formatNumber(stats.orders)}
          hint={stats.lastOrderAt ? `last ${formatDateTime(stats.lastOrderAt)}` : 'no orders yet'}
        />
        <Metric label="Average order" value={formatMoney(stats.averageOrder)} hint="per delivered order" />
        <Metric
          label="Delivery success"
          value={stats.successRate === null ? '—' : `${stats.successRate}%`}
          hint={`${stats.delivered} of ${stats.delivered + stats.failed + stats.cancelled} finished orders`}
        />
      </div>

      <OrderBreakdown stats={stats} />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <CustomerOrders customerId={customer.id} />
        </div>

        <div className="space-y-4">
          <CustomerProfileForm key={`${customer.id}-${customer.updatedAt}`} customer={customer} canEdit={canEdit && !customer.isStaff} />
          <AddressBook customer={customer} canEdit={canEdit} />
        </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        danger
        loading={removal.isPending}
        title="Delete customer permanently?"
        message={`${customer.name}'s account, saved addresses and sign-in tokens will be deleted. This cannot be undone.`}
        confirmLabel="Delete customer"
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => removal.mutate()}
      />
    </div>
  );
}