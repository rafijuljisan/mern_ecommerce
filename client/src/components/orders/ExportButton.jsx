import { useState } from 'react';
import { Download } from 'lucide-react';
import { exportOrders } from '@/api/orderBulk';
import Button from '@/components/ui/Button';
import { useToast } from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';

/** Downloads the orders matching the current filters as a CSV file. */
export default function ExportButton({ params }) {
  const toast = useToast();
  const [loading, setLoading] = useState(false);

  const run = async () => {
    setLoading(true);
    try {
      await exportOrders(params);
    } catch (error) {
      toast.error(parseApiError(error, 'Could not export the orders.').message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button variant="secondary" size="sm" onClick={run} loading={loading}>
      <Download className="size-4" aria-hidden="true" />
      Export CSV
    </Button>
  );
}