import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Heart, X } from 'lucide-react';
import { WISHLIST_KEY, fetchWishlist, removeFromWishlist } from '@/api/account';
import { ListSkeleton, LoadError } from '@/components/account/QueryStates';
import ProductCard from '@/components/product/ProductCard';
import EmptyState from '@/components/ui/EmptyState';
import LoadingButton from '@/components/ui/LoadingButton';
import usePageTitle from '@/hooks/usePageTitle';
import useToast from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';

export default function WishlistPage() {
  usePageTitle('My wishlist');
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data: products, isPending, error, refetch } = useQuery({ queryKey: WISHLIST_KEY, queryFn: fetchWishlist });

  const remove = useMutation({
    mutationFn: removeFromWishlist,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: WISHLIST_KEY });
      toast.success('Removed from your wishlist.');
    },
    onError: (caught) => toast.error(parseApiError(caught, 'Could not remove the product.').message),
  });

  if (isPending) return <ListSkeleton rows={2} height="h-64" />;
  if (error) return <LoadError error={error} onRetry={refetch} fallback="We could not load your wishlist." />;

  if (products.length === 0) {
    return (
      <EmptyState icon={Heart} title="Your wishlist is empty" text="Products you save will show up here.">
        <Link to="/shop" className="sf-btn sf-btn--primary">
          Browse the shop
        </Link>
      </EmptyState>
    );
  }

  return (
    <section aria-labelledby="wishlist-title">
      <h2 id="wishlist-title" className="mb-3 text-lg">
        My wishlist
      </h2>

      <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
        {products.map((product) => (
          <li key={product.id} className="flex min-w-0 flex-col gap-2">
            <ProductCard product={product} className="flex-1" />
            <LoadingButton
              variant="ghost"
              size="sm"
              block
              loading={remove.isPending && remove.variables === product.id}
              aria-label={`Remove ${product.name} from wishlist`}
              onClick={() => remove.mutate(product.id)}
            >
              <X className="size-3.5" aria-hidden="true" />
              Remove
            </LoadingButton>
          </li>
        ))}
      </ul>
    </section>
  );
}
