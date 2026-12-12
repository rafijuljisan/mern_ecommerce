import { Card, CardHeader } from '@/components/ui/Card';
import { SkeletonChart, SkeletonList, SkeletonStat, SkeletonTable } from '@/components/ui/Skeleton';

/** Loading state that mirrors the real dashboard layout, so nothing jumps when data arrives. */
export default function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <SkeletonStat key={`sales-${index}`} delay={index * 80} label="Loading sales" />
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <SkeletonStat key={`orders-${index}`} delay={index * 80 + 200} label="Loading orders" />
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="This week" subtitle="Loading…" />
          <div className="px-5 pb-5 pt-4">
            <SkeletonChart height={250} label="Loading chart" />
          </div>
        </Card>

        <Card>
          <CardHeader title="Best sellers" subtitle="Loading…" />
          <div className="px-5 pb-3">
            <SkeletonList rows={5} avatar={false} label="Loading best sellers" />
          </div>
        </Card>
      </div>

      <SkeletonTable rows={6} columns={7} label="Loading recent orders" />
    </div>
  );
}