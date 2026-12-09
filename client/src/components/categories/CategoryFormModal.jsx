import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  CATEGORIES_KEY,
  categoryLabel,
  collectDescendantIds,
  createCategory,
  deleteCategoryImage,
  flattenCategories,
  updateCategory,
  uploadCategoryImage,
} from '@/api/categories';
import ImageUpload from '@/components/settings/ImageUpload';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import { Field, SelectInput, TextArea, TextInput, ToggleRow } from '@/components/ui/fields';
import { useToast } from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';

/** Deletes images that were uploaded in this modal but are not kept by the saved category. */
function discardUploads(uploaded, keep = []) {
  const keepSet = new Set(keep.filter(Boolean));

  for (const file of uploaded) {
    if (!keepSet.has(file)) deleteCategoryImage(file).catch(() => {});
  }
  uploaded.clear();
}

/**
 * Create / edit modal.
 *  - `category` set: edit mode. Otherwise create mode, optionally inside `defaultParentId`.
 *  - `rows` is the flat category list (for the parent dropdown).
 * Mount it only while it is open (use a `key` to reset it): the form state starts from props.
 */
export default function CategoryFormModal({ category, defaultParentId = '', rows, onClose }) {
  const isEdit = Boolean(category);
  const formId = useId();
  const toast = useToast();
  const queryClient = useQueryClient();

  const nameRef = useRef(null);
  const uploadedRef = useRef(new Set());
  const savingRef = useRef(false);

  const [errors, setErrors] = useState({});
  const [form, setForm] = useState(() => ({
    name: category?.name ?? '',
    slug: category?.slug ?? '',
    parentId: category ? category.parentId ?? '' : defaultParentId,
    image: category?.image ?? '',
    ogImage: category?.ogImage ?? '',
    isActive: category?.isActive ?? true,
    showOnMenu: category?.showOnMenu ?? false,
    metaTitle: category?.metaTitle ?? '',
    metaDescription: category?.metaDescription ?? '',
  }));

  // Modal focuses its own panel when it opens; this effect runs after it, so the name field wins.
  useEffect(() => {
    nameRef.current?.focus();
  }, []);

  const set = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => (current[key] ? { ...current, [key]: undefined } : current));
  };

  const parentOptions = useMemo(() => {
    // A category cannot be moved into itself or into one of its own children.
    const blocked = category ? new Set([category.id, ...collectDescendantIds(rows, category.id)]) : new Set();

    return [
      { value: '', label: 'None (top level)' },
      ...flattenCategories(rows)
        .filter((item) => !blocked.has(item.id))
        .map((item) => ({ value: item.id, label: categoryLabel(item) })),
    ];
  }, [rows, category]);

  const upload = useCallback(async (file) => {
    const result = await uploadCategoryImage(file);
    uploadedRef.current.add(result.file);
    return result;
  }, []);

  const handleClose = useCallback(() => {
    if (savingRef.current) return;
    discardUploads(uploadedRef.current);
    onClose();
  }, [onClose]);

  const mutation = useMutation({
    mutationFn: (payload) => (isEdit ? updateCategory(category.id, payload) : createCategory(payload)),
    onSuccess: (saved) => {
      discardUploads(uploadedRef.current, [saved.image, saved.ogImage]);
      queryClient.invalidateQueries({ queryKey: CATEGORIES_KEY });
      toast.success(isEdit ? 'Category updated.' : 'Category created.');
      savingRef.current = false;
      onClose();
    },
    onError: (error) => {
      savingRef.current = false;
      const { message, fieldErrors } = parseApiError(error, 'Could not save the category.');
      setErrors(fieldErrors);
      if (Object.keys(fieldErrors).length === 0) toast.error(message);
    },
  });

  const submit = (event) => {
    event.preventDefault();

    if (!form.name.trim()) {
      setErrors({ name: 'Name is required' });
      nameRef.current?.focus();
      return;
    }

    savingRef.current = true;
    mutation.mutate({
      name: form.name.trim(),
      slug: form.slug.trim() || undefined, // empty = keep the current slug / generate one from the name
      parentId: form.parentId || null,
      image: form.image || null,
      ogImage: form.ogImage || null,
      isActive: form.isActive,
      showOnMenu: form.showOnMenu,
      metaTitle: form.metaTitle.trim() || null,
      metaDescription: form.metaDescription.trim() || null,
    });
  };

  return (
    <Modal
      open
      onClose={handleClose}
      title={isEdit ? 'Edit category' : 'Add category'}
      description={isEdit ? category.name : 'Top-level or inside another category.'}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={handleClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" form={formId} size="sm" loading={mutation.isPending}>
            {isEdit ? 'Save changes' : 'Create category'}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="space-y-4">
        <Field label="Name" required name="name" htmlFor={`${formId}-name`} error={errors.name}>
          <TextInput
            ref={nameRef}
            id={`${formId}-name`}
            value={form.name}
            maxLength={255}
            error={errors.name}
            onChange={(event) => set('name', event.target.value)}
          />
        </Field>

        <Field
          label="Slug"
          name="slug"
          htmlFor={`${formId}-slug`}
          error={errors.slug}
          hint={isEdit ? 'Changing the slug changes the category URL.' : 'Leave empty to generate it from the name.'}
        >
          <TextInput
            id={`${formId}-slug`}
            value={form.slug}
            maxLength={255}
            prefix="/"
            error={errors.slug}
            onChange={(event) => set('slug', event.target.value)}
          />
        </Field>

        <Field label="Parent category" name="parentId" htmlFor={`${formId}-parent`} error={errors.parentId}>
          <SelectInput
            id={`${formId}-parent`}
            options={parentOptions}
            value={form.parentId}
            error={errors.parentId}
            onChange={(event) => set('parentId', event.target.value)}
          />
        </Field>

        <Field label="Image" name="image" error={errors.image}>
          <ImageUpload value={form.image} uploader={upload} onChange={(file) => set('image', file || '')} />
        </Field>

        <div className="space-y-3 rounded-md border border-slate-200 p-3">
          <ToggleRow
            label="Active"
            description="Inactive categories are hidden from the store."
            checked={form.isActive}
            onChange={(value) => set('isActive', value)}
          />
          <ToggleRow
            label="Show on menu"
            description="List this category in the storefront navigation."
            checked={form.showOnMenu}
            onChange={(value) => set('showOnMenu', value)}
          />
        </div>

        <div className="space-y-4 border-t border-slate-100 pt-4">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">SEO (optional)</p>

          <Field label="Meta title" name="metaTitle" htmlFor={`${formId}-meta-title`} error={errors.metaTitle}>
            <TextInput
              id={`${formId}-meta-title`}
              value={form.metaTitle}
              maxLength={255}
              error={errors.metaTitle}
              onChange={(event) => set('metaTitle', event.target.value)}
            />
          </Field>

          <Field label="Meta description" name="metaDescription" htmlFor={`${formId}-meta-description`} error={errors.metaDescription}>
            <TextArea
              id={`${formId}-meta-description`}
              value={form.metaDescription}
              rows={3}
              maxLength={1000}
              showCount
              error={errors.metaDescription}
              onChange={(event) => set('metaDescription', event.target.value)}
            />
          </Field>

          <Field label="Social share image" name="ogImage" error={errors.ogImage}>
            <ImageUpload value={form.ogImage} uploader={upload} onChange={(file) => set('ogImage', file || '')} />
          </Field>
        </div>
      </form>
    </Modal>
  );
}