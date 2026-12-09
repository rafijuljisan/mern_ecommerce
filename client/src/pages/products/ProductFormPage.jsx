import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ExternalLink, Save } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CATEGORIES_KEY, fetchCategories, flattenCategories } from '@/api/categories';
import { PRODUCT_LIST_KEY, createProduct, deleteProduct, fetchProduct, productKey, updateProduct } from '@/api/products';
import GeneralPanel from '@/components/products/form/GeneralPanel';
import InventoryPanel from '@/components/products/form/InventoryPanel';
import MediaPanel from '@/components/products/form/MediaPanel';
import PricingPanel from '@/components/products/form/PricingPanel';
import { AttributesPanel, FaqsPanel } from '@/components/products/form/RowListPanels';
import SeoPanel from '@/components/products/form/SeoPanel';
import { OrganizationPanel, PublishPanel, ShippingPanel } from '@/components/products/form/SidebarPanels';
import VariantsPanel from '@/components/products/form/VariantsPanel';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { STOREFRONT_URL } from '@/config/app';
import { useAuth } from '@/hooks/useAuth';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useToast } from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';
import { emptyForm, readServerIssues, toForm, toPayload, validateForm } from '@/lib/productModel';

const Block = ({ className }) => <div className={`animate-pulse rounded bg-slate-200/70 ${className}`} />;

function FormSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-label="Loading product">
      <Block className="h-9 w-72" />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <Block className="h-80 w-full" />
          <Block className="h-48 w-full" />
        </div>
        <div className="space-y-4">
          <Block className="h-72 w-full" />
          <Block className="h-48 w-full" />
        </div>
      </div>
    </div>
  );
}

/** Scrolls to the first field (or row) that has an error. */
function scrollToFirstError(errors) {
  requestAnimationFrame(() => {
    for (const key of Object.keys(errors)) {
      const parts = key.split('.');
      const element =
        document.querySelector(`[data-field="${key}"]`) ??
        document.querySelector(`[data-field="${parts.slice(0, 2).join('.')}"]`) ??
        document.querySelector(`[data-field="${parts[0]}"]`);

      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
    }
  });
}

function ProductEditor({ initial, productId, product }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { can } = useAuth();

  const [form, setForm] = useState(() => initial ?? emptyForm());
  const [baseline, setBaseline] = useState(form);
  const [serverErrors, setServerErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [attempted, setAttempted] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const categoriesQuery = useQuery({ queryKey: CATEGORIES_KEY, queryFn: fetchCategories, staleTime: 5 * 60_000, retry: false });
  const categories = useMemo(() => flattenCategories(categoriesQuery.data ?? []), [categoriesQuery.data]);

  /** update({ field: value }) or update((current) => ({ field: value })). */
  const update = useCallback((patch) => {
    setForm((current) => ({ ...current, ...(typeof patch === 'function' ? patch(current) : patch) }));
    setServerErrors((current) => (Object.keys(current).length > 0 ? {} : current));
  }, []);

  const dirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(baseline), [form, baseline]);
  const clientErrors = useMemo(() => validateForm(form), [form]);
  const errors = useMemo(() => ({ ...serverErrors, ...(attempted ? clientErrors : {}) }), [serverErrors, attempted, clientErrors]);

  const mutation = useMutation({
    mutationFn: (payload) => (productId ? updateProduct(productId, payload) : createProduct(payload)),
    onSuccess: (saved) => {
      const next = toForm(saved);
      queryClient.setQueryData(productKey(saved.id), saved);
      queryClient.invalidateQueries({ queryKey: PRODUCT_LIST_KEY });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });

      setBaseline(next);
      setForm(next);
      setServerErrors({});
      setFormError('');
      setAttempted(false);
      toast.success(productId ? 'Product saved.' : 'Product created.');

      if (!productId) navigate(`/products/${saved.id}/edit`, { replace: true });
    },
    onError: (error) => {
      const issues = readServerIssues(error);
      const parsed = parseApiError(error, 'Could not save the product.');
      const lines = Object.values(issues);

      setServerErrors(issues);
      setFormError(lines.length > 0 ? `${parsed.message}: ${lines.slice(0, 3).join(' · ')}` : parsed.message);
      toast.error(parsed.message);
      if (lines.length > 0) scrollToFirstError(issues);
    },
  });

  const removeMutation = useMutation({
    mutationFn: () => deleteProduct(productId),
    onSuccess: () => {
      toast.success('Product deleted.');
      queryClient.removeQueries({ queryKey: productKey(productId) });
      queryClient.invalidateQueries({ queryKey: PRODUCT_LIST_KEY });
      navigate('/products', { replace: true });
    },
    onError: (error) => {
      toast.error(parseApiError(error, 'Could not delete the product.').message);
      setConfirmDelete(false);
    },
  });

  const save = useCallback(() => {
    if (mutation.isPending) return;

    setAttempted(true);
    setFormError('');

    const found = validateForm(form);
    if (Object.keys(found).length > 0) {
      setFormError('Fix the highlighted fields before saving.');
      scrollToFirstError(found);
      return;
    }

    mutation.mutate(toPayload(form));
  }, [form, mutation]);

  const discard = () => {
    setForm(baseline);
    setServerErrors({});
    setFormError('');
    setAttempted(false);
  };

  // Ctrl/Cmd + S saves.
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        saveRef.current();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Warn before closing the tab with unsaved changes.
  useEffect(() => {
    if (!dirty) return undefined;

    const onBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };

    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const storeUrl = product && baseline.slug ? `${STOREFRONT_URL}/shop/${baseline.slug}` : null;
  const sharedProps = { form, errors, update };

  return (
    <div className="space-y-4">
      <div className="sticky top-0 z-20 -mx-4 -mt-4 border-b border-slate-200 bg-slate-50/95 px-4 py-2.5 backdrop-blur lg:-mx-6 lg:-mt-6 lg:px-6">
        <div className="flex flex-wrap items-center gap-3">
          <Link to="/products" aria-label="Back to products" className="rounded p-1.5 text-slate-500 transition hover:bg-slate-200 hover:text-slate-900">
            <ArrowLeft className="size-4" />
          </Link>

          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-bold leading-tight text-slate-900">{productId ? form.name || 'Edit product' : 'New product'}</h1>
            <p className="text-xs text-slate-500">{productId ? 'Edit product' : 'Fill in the details, then save.'}</p>
          </div>

          {dirty && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
              <span className="size-2 rounded-full bg-amber-500" aria-hidden="true" />
              Unsaved changes
            </span>
          )}

          {storeUrl && (
            <a href={storeUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 transition hover:text-primary-600">
              View in store <ExternalLink className="size-3.5" aria-hidden="true" />
            </a>
          )}

          {dirty && (
            <Button variant="ghost" size="sm" onClick={discard} disabled={mutation.isPending}>
              Discard
            </Button>
          )}

          <Button size="sm" onClick={save} loading={mutation.isPending} disabled={!dirty && Boolean(productId)}>
            {!mutation.isPending && <Save className="size-4" aria-hidden="true" />}
            {mutation.isPending ? 'Saving…' : productId ? 'Save changes' : 'Create product'}
          </Button>
        </div>
      </div>

      {formError && <Alert variant="error">{formError}</Alert>}

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-4">
          <GeneralPanel {...sharedProps} />
          <MediaPanel {...sharedProps} />
          <PricingPanel {...sharedProps} />
          <InventoryPanel {...sharedProps} />
          <VariantsPanel {...sharedProps} productId={productId} />
          <AttributesPanel {...sharedProps} />
          <FaqsPanel {...sharedProps} />
          <SeoPanel {...sharedProps} />
        </div>

        <div className="min-w-0 space-y-4">
          <PublishPanel {...sharedProps} product={product} canDelete={can('products.delete')} onDelete={() => setConfirmDelete(true)} />
          <OrganizationPanel {...sharedProps} categories={categories} categoriesLoading={categoriesQuery.isPending} />
          <ShippingPanel {...sharedProps} />
        </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        danger
        loading={removeMutation.isPending}
        title="Delete this product?"
        message={`“${baseline.name}” will be permanently deleted together with its images. Existing orders keep their own copy of the items. This cannot be undone.`}
        confirmLabel="Delete product"
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => removeMutation.mutate()}
      />
    </div>
  );
}

export default function ProductFormPage() {
  const { id } = useParams();

  const query = useQuery({
    queryKey: productKey(id),
    queryFn: () => fetchProduct(id),
    enabled: Boolean(id),
    retry: false,
    staleTime: 0,
    refetchOnMount: 'always',
  });

  usePageTitle(id ? query.data?.name ?? 'Edit product' : 'New product');

  if (!id) return <ProductEditor key="new" initial={null} productId={null} product={null} />;

  if (query.isPending) return <FormSkeleton />;

  if (query.isError) {
    const { message, status } = parseApiError(query.error, 'Could not load this product.');
    const missing = [400, 404, 422].includes(status);

    return (
      <div className="space-y-4">
        <Link to="/products" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900">
          <ArrowLeft className="size-4" aria-hidden="true" /> Back to products
        </Link>

        {missing ? (
          <div className="mx-auto mt-6 max-w-md rounded-md border border-slate-200 bg-white p-8 text-center">
            <h1 className="text-lg font-bold text-slate-900">Product not found</h1>
            <p className="mt-1.5 text-sm text-slate-500">It may have been deleted, or the link is wrong.</p>
          </div>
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

  return <ProductEditor key={query.data.id} initial={toForm(query.data)} productId={id} product={query.data} />;
}