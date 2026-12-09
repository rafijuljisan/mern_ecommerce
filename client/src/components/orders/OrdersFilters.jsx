import { X } from 'lucide-react';
import { Select } from '@/components/settings/controls';
import DateRangeFilter from '@/components/ui/DateRangeFilter';
import {
  CHANNEL_OPTIONS,
  CONFIRMATION_OPTIONS,
  COURIER_OPTIONS,
  METHOD_OPTIONS,
  SORT_OPTIONS,
  VALUE_OPTIONS,
  channelName,
  courierName,
  methodName,
  valueRangeName,
} from '@/config/orders';

function Field({ label, children }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold text-slate-600">{label}</p>
      {children}
    </div>
  );
}

/** The filter panel under the toolbar. */
export default function OrdersFilters({ filters, sortKey, order, onChange }) {
  const pick = (key) => (event) => onChange({ [key]: event.target.value });

  return (
    <div className="grid gap-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-2 xl:grid-cols-4">
      <Field label="Order date">
        <DateRangeFilter
          from={filters.dateStart ?? ''}
          to={filters.dateEnd ?? ''}
          onChange={(from, to) => onChange({ dateStart: from, dateEnd: to })}
        />
      </Field>

      <div className="space-y-4">
        <Field label="Payment method">
          <Select options={METHOD_OPTIONS} value={filters.method ?? ''} onChange={pick('method')} />
        </Field>
        <Field label="Order value">
          <Select options={VALUE_OPTIONS} value={filters.orderLimit ?? ''} onChange={pick('orderLimit')} />
        </Field>
      </div>

      <div className="space-y-4">
        <Field label="Courier">
          <Select options={COURIER_OPTIONS} value={filters.courier ?? ''} onChange={pick('courier')} />
        </Field>
        <Field label="Sales channel">
          <Select options={CHANNEL_OPTIONS} value={filters.channel ?? ''} onChange={pick('channel')} />
        </Field>
      </div>

      <div className="space-y-4">
        <Field label="Confirmation">
          <Select
            options={CONFIRMATION_OPTIONS}
            value={filters.confirmedBy === 'none' ? 'none' : ''}
            onChange={pick('confirmedBy')}
          />
        </Field>
        <Field label="Sort by">
          <Select
            options={SORT_OPTIONS}
            value={`${sortKey}:${order}`}
            onChange={(event) => {
              const [sort, direction] = event.target.value.split(':');
              onChange({ sort, order: direction });
            }}
          />
        </Field>
      </div>
    </div>
  );
}

/** Removable chips for every active filter. */
export function FilterChips({ filters, onChange, onClear }) {
  const chips = [];

  if (filters.search) chips.push({ id: 'search', label: `Search: “${filters.search}”`, clear: { search: '' } });
  if (filters.method) chips.push({ id: 'method', label: methodName(filters.method), clear: { method: '' } });
  if (filters.courier) chips.push({ id: 'courier', label: courierName(filters.courier), clear: { courier: '' } });
  if (filters.channel) chips.push({ id: 'channel', label: channelName(filters.channel), clear: { channel: '' } });
  if (filters.orderLimit) chips.push({ id: 'value', label: valueRangeName(filters.orderLimit), clear: { orderLimit: '' } });

  if (filters.dateStart || filters.dateEnd) {
    chips.push({
      id: 'date',
      label: `Ordered ${filters.dateStart || '…'} → ${filters.dateEnd || '…'}`,
      clear: { dateStart: '', dateEnd: '' },
    });
  }

  if (filters.confirmedBy === 'none') {
    chips.push({ id: 'confirmed', label: 'Not confirmed yet', clear: { confirmedBy: '' } });
  } else if (filters.confirmedBy) {
    chips.push({ id: 'confirmed', label: 'Confirmed by selected staff', clear: { confirmedBy: '' } });
  }

  if (filters.confirmedFrom || filters.confirmedTo) {
    chips.push({
      id: 'confirmedRange',
      label: `Confirmed ${filters.confirmedFrom || '…'} → ${filters.confirmedTo || '…'}`,
      clear: { confirmedFrom: '', confirmedTo: '' },
    });
  }

  if (chips.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {chips.map((chip) => (
        <span
          key={chip.id}
          className="inline-flex items-center gap-1 rounded-full bg-primary-50 py-1 pl-3 pr-1.5 text-xs font-semibold text-primary-700 ring-1 ring-inset ring-primary-200"
        >
          {chip.label}
          <button
            type="button"
            onClick={() => onChange(chip.clear)}
            aria-label={`Remove filter: ${chip.label}`}
            className="rounded-full p-0.5 transition hover:bg-primary-100"
          >
            <X className="size-3.5" />
          </button>
        </span>
      ))}

      <button type="button" onClick={onClear} className="text-xs font-semibold text-slate-500 transition hover:text-slate-800">
        Clear all
      </button>
    </div>
  );
}