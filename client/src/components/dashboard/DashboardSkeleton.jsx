import { Card } from '@/components/ui/Card';

const Block = ({ className }) => <div className={`animate-pulse rounded-md bg-slate-200/70 ${className}`} />;

export default function DashboardSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading dashboard">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => (
          <Card key={i} className="space-y-4 p-5">
            <div className="flex items-center gap-2.5">
              <Block className="size-9" />
              <Block className="h-3 w-24" />
            </div>
            <Block className="h-7 w-32" />
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Card key={i} className="flex items-center gap-4 p-5">
            <Block className="size-11" />
            <div className="space-y-2">
              <Block className="h-3 w-20" />
              <Block className="h-5 w-12" />
            </div>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="p-5 xl:col-span-2">
          <Block className="h-72 w-full" />
        </Card>
        <Card className="p-5">
          <Block className="h-72 w-full" />
        </Card>
      </div>
    </div>
  );
}