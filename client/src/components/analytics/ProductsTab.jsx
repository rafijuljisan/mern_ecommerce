import { Package } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { EmptyState, Th } from '@/components/ui/TableParts';
import { formatMoney, formatNumber } from '@/lib/format';

export default function ProductsTab({ report }) {
  const products = report.bestSelling;
  const topUnits = Math.max(...products.map((product) => product.quantity), 0);

  return (
    <Card className="pb-2">
      <CardHeader title="Best selling products" subtitle={`Top 10 by units sold · ${report.range.label}`} />

      {products.length === 0 ? (
        <EmptyState icon={Package} title="No products sold in this period" text="Pick another period to see the best sellers." />
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-y border-slate-100 bg-slate-50/60">
              <tr>
                <Th className="w-10 pl-5">#</Th>
                <Th>Product</Th>
                <Th align="right">Units</Th>
                <Th align="right">Orders</Th>
                <Th align="right" className="pr-5">
                  Revenue
                </Th>
                <Th className="hidden w-40 md:table-cell">Share of top seller</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {products.map((product, index) => (
                <tr key={`${product.name}-${index}`} className="hover:bg-slate-50/60">
                  <td className="py-3 pl-5 pr-3 text-xs font-semibold text-slate-400">{index + 1}</td>
                  <td className="px-3 py-3 font-medium text-slate-800">{product.name}</td>
                  <td className="px-3 py-3 text-right font-semibold text-slate-900">{formatNumber(product.quantity)}</td>
                  <td className="px-3 py-3 text-right text-slate-600">{formatNumber(product.orders)}</td>
                  <td className="py-3 pl-3 pr-5 text-right font-semibold text-slate-900">{formatMoney(product.revenue)}</td>
                  <td className="hidden px-3 py-3 md:table-cell">
                    <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-primary-500"
                        style={{ width: `${topUnits ? (product.quantity / topUnits) * 100 : 0}%` }}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}