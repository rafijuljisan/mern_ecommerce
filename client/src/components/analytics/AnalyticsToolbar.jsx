import { Download, FileText, FileSpreadsheet, Package } from 'lucide-react';
import Button from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import DateRangeFilter from '@/components/ui/DateRangeFilter';
import { BASES, PERIODS } from '@/config/analytics';
import { Segmented } from './parts';

const EXPORTS = [
  { kind: 'sales.csv', label: 'Sales CSV', icon: FileSpreadsheet },
  { kind: 'products.csv', label: 'Products CSV', icon: Package },
  { kind: 'report.pdf', label: 'PDF report', icon: FileText },
];

/** Period, revenue basis and the three downloads. onChange receives a partial { period, from, to, basis }. */
export default function AnalyticsToolbar({ period, from, to, basis, onChange, onExport, exporting, rangeLabel, showExports }) {
  return (
    <Card className="space-y-4 p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <Segmented label="Period" options={PERIODS} value={period} onChange={(id) => onChange({ period: id })} />
          {rangeLabel && <p className="text-xs font-medium text-slate-500">{rangeLabel}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Segmented label="Revenue basis" size="sm" options={BASES} value={basis} onChange={(id) => onChange({ basis: id })} />

          {showExports &&
            EXPORTS.map(({ kind, label, icon: Icon }) => (
              <Button key={kind} variant="secondary" size="sm" loading={exporting === kind} disabled={Boolean(exporting)} onClick={() => onExport(kind)}>
                {exporting !== kind && <Icon className="size-4" aria-hidden="true" />}
                {label}
                <Download className="size-3.5 text-slate-400" aria-hidden="true" />
              </Button>
            ))}
        </div>
      </div>

      {period === 'custom' && (
        <div className="max-w-md border-t border-slate-100 pt-4">
          <DateRangeFilter from={from} to={to} onChange={(start, end) => onChange({ period: 'custom', from: start, to: end })} />
          {!(from && to) && <p className="mt-2 text-xs text-slate-500">Pick a start and an end date to load the report.</p>}
        </div>
      )}
    </Card>
  );
}