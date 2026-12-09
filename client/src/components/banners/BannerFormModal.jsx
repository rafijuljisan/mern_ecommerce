import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { BANNERS_KEY, createBanner, deleteBannerImage, updateBanner, uploadBannerImage } from '@/api/banners';
import ImageUpload from '@/components/settings/ImageUpload';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import { Field, SelectInput, TextInput, ToggleRow } from '@/components/ui/fields';
import { BANNER_TYPES, MAX_BANNER_MB } from '@/config/banners';
import { useRecordForm } from '@/hooks/useRecordForm';
import { titleCase } from '@/lib/format';

const LINK_RE = /^(https?:\/\/\S+|\/\S*)$/i;

/** Deletes images that were uploaded in this modal but are not kept by the saved banner. */
function discardUploads(uploaded, keep = []) {
  const keepSet = new Set(keep.filter(Boolean));

  for (const file of uploaded) {
    if (!keepSet.has(file)) deleteBannerImage(file).catch(() => {});
  }
  uploaded.clear();
}

function validate(form) {
  const errors = {};
  const sortOrder = Number(form.sortOrder);

  if (!form.image) errors.image = 'Choose a banner image';
  if (form.linkUrl.trim() && !LINK_RE.test(form.linkUrl.trim())) errors.linkUrl = 'Enter a full URL (https://…) or a path starting with /';
  if (!form.bannerType) errors.bannerType = 'Choose a type';
  if (form.sortOrder === '' || !Number.isInteger(sortOrder) || sortOrder < 0) errors.sortOrder = 'Use a whole number, 0 or more';

  return errors;
}

/** Create / edit modal. Mount it only while open (use a `key`): the form starts from props. */
export default function BannerFormModal({ banner, onClose }) {
  const isEdit = Boolean(banner);
  const formId = useId();
  const titleRef = useRef(null);
  const uploadedRef = useRef(new Set());

  const [form, setForm] = useState(() => ({
    title: banner?.title ?? '',
    linkUrl: banner?.linkUrl ?? '',
    bannerType: banner?.bannerType ?? 'slider',
    sortOrder: String(banner?.sortOrder ?? 0),
    isActive: banner?.isActive ?? true,
    image: banner?.image ?? '',
    mobileImage: banner?.mobileImage ?? '',
  }));

  const discard = useCallback(() => discardUploads(uploadedRef.current), []);

  const { errors, setErrors, clearError, saving, submit, close } = useRecordForm({
    queryKey: BANNERS_KEY,
    noun: 'banner',
    isEdit,
    onClose,
    beforeClose: discard,
    onSaved: (saved) => discardUploads(uploadedRef.current, [saved.image, saved.mobileImage]),
    save: (payload) => (isEdit ? updateBanner(banner.id, payload) : createBanner(payload)),
  });

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  const upload = useCallback(async (file) => {
    const result = await uploadBannerImage(file);
    uploadedRef.current.add(result.file);
    return result;
  }, []);

  const set = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    clearError(key);
  };

  // A migrated banner may carry an image reference the upload rules do not know: only send images that changed.
  const typeOptions = useMemo(() => {
    const known = BANNER_TYPES.some((type) => type.value === form.bannerType);
    return known ? BANNER_TYPES : [...BANNER_TYPES, { value: form.bannerType, label: titleCase(form.bannerType) }];
  }, [form.bannerType]);

  const onSubmit = (event) => {
    event.preventDefault();

    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) {
      document.getElementById(formId)?.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }

    const payload = {
      title: form.title.trim() || null,
      linkUrl: form.linkUrl.trim() || null,
      bannerType: form.bannerType,
      sortOrder: Number(form.sortOrder),
      isActive: form.isActive,
    };

    if (!isEdit || form.image !== banner.image) payload.image = form.image;
    if (form.mobileImage !== (banner?.mobileImage ?? '')) payload.mobileImage = form.mobileImage || null;

    submit(payload);
  };

  return (
    <Modal
      open
      onClose={close}
      title={isEdit ? 'Edit banner' : 'Add banner'}
      description={isEdit ? banner.title || 'Untitled banner' : 'Shown on the storefront home page.'}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={close} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form={formId} size="sm" loading={saving}>
            {isEdit ? 'Save changes' : 'Create banner'}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={onSubmit} noValidate className="space-y-4">
        <Field label="Banner image" required name="image" error={errors.image}>
          <ImageUpload value={form.image} uploader={upload} maxMB={MAX_BANNER_MB} onChange={(file) => set('image', file || '')} />
        </Field>

        <Field label="Mobile image" name="mobileImage" error={errors.mobileImage} hint="Optional. Used on small screens instead of the main image.">
          <ImageUpload value={form.mobileImage} uploader={upload} maxMB={MAX_BANNER_MB} onChange={(file) => set('mobileImage', file || '')} />
        </Field>

        <Field label="Title" name="title" htmlFor={`${formId}-title`} error={errors.title}>
          <TextInput
            ref={titleRef}
            id={`${formId}-title`}
            value={form.title}
            maxLength={255}
            error={errors.title}
            onChange={(event) => set('title', event.target.value)}
          />
        </Field>

        <Field label="Link" name="linkUrl" htmlFor={`${formId}-link`} error={errors.linkUrl} hint="Where the banner goes when clicked. Leave empty for no link.">
          <TextInput
            id={`${formId}-link`}
            value={form.linkUrl}
            maxLength={255}
            placeholder="https://… or /shop/my-product"
            error={errors.linkUrl}
            onChange={(event) => set('linkUrl', event.target.value)}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Type" required name="bannerType" htmlFor={`${formId}-type`} error={errors.bannerType}>
            <SelectInput
              id={`${formId}-type`}
              options={typeOptions}
              value={form.bannerType}
              error={errors.bannerType}
              onChange={(event) => set('bannerType', event.target.value)}
            />
          </Field>

          <Field label="Order" required name="sortOrder" htmlFor={`${formId}-order`} error={errors.sortOrder} hint="Lower numbers come first.">
            <TextInput
              id={`${formId}-order`}
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              value={form.sortOrder}
              error={errors.sortOrder}
              onChange={(event) => set('sortOrder', event.target.value)}
            />
          </Field>
        </div>

        <div className="rounded-md border border-slate-200 p-3">
          <ToggleRow label="Active" description="Inactive banners are hidden from the store." checked={form.isActive} onChange={(value) => set('isActive', value)} />
        </div>
      </form>
    </Modal>
  );
}