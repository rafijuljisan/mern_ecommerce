import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { BANNERS_KEY, createBanner, deleteBannerImage, updateBanner, uploadBannerImage } from '@/api/banners';
import ImageUpload from '@/components/settings/ImageUpload';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import { Field, SelectInput, TextArea, TextInput, ToggleRow } from '@/components/ui/fields';
import { BANNER_TYPES, MAX_BANNER_MB } from '@/config/banners';
import { useRecordForm } from '@/hooks/useRecordForm';
import { titleCase } from '@/lib/format';

const LINK_RE = /^(https?:\/\/\S+|\/\S*)$/i;
const HEX_RE = /^#[0-9a-f]{6}$/i;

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

  for (const key of ['ctaUrl', 'cta2Url']) {
    if (form[key].trim() && !LINK_RE.test(form[key].trim())) {
      errors[key] = 'Enter a full URL (https://…) or a path starting with /';
    }
  }

  for (const key of ['colorA', 'colorB']) {
    if (form[key].trim() && !HEX_RE.test(form[key].trim())) errors[key] = 'Use a hex colour like #1a2b3c';
  }
  if (form.sortOrder === '' || !Number.isInteger(sortOrder) || sortOrder < 0) errors.sortOrder = 'Use a whole number, 0 or more';

  return errors;
}

/** Hex colour override with a native picker. Empty means "use the colour picked automatically from the image". */
function ColorField({ id, value, autoColor, error, onChange }) {
  const picked = HEX_RE.test(value) ? value : HEX_RE.test(autoColor ?? '') ? autoColor : '#888888';

  return (
    <div className="flex items-center gap-2">
      <input
        type="color"
        aria-label="Pick a colour"
        value={picked}
        onChange={(event) => onChange(event.target.value)}
        className="h-9 w-10 shrink-0 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
      />
      <TextInput
        id={id}
        value={value}
        maxLength={7}
        placeholder={autoColor || 'Auto'}
        error={error}
        onChange={(event) => onChange(event.target.value.trim())}
      />
      {value && (
        <Button type="button" variant="ghost" size="sm" onClick={() => onChange('')}>
          Auto
        </Button>
      )}
    </div>
  );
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
    eyebrow: banner?.eyebrow ?? '',
    heading: banner?.heading ?? '',
    text: banner?.text ?? '',
    ctaLabel: banner?.ctaLabel ?? '',
    ctaUrl: banner?.ctaUrl ?? '',
    cta2Label: banner?.cta2Label ?? '',
    cta2Url: banner?.cta2Url ?? '',
    colorA: banner?.colorA ?? '',
    colorB: banner?.colorB ?? '',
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
      eyebrow: form.eyebrow.trim() || null,
      heading: form.heading.trim() || null,
      text: form.text.trim() || null,
      ctaLabel: form.ctaLabel.trim() || null,
      ctaUrl: form.ctaUrl.trim() || null,
      cta2Label: form.cta2Label.trim() || null,
      cta2Url: form.cta2Url.trim() || null,
      colorA: form.colorA.trim() || null,
      colorB: form.colorB.trim() || null,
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

        {form.bannerType === 'slider' && (
          <div className="space-y-4 rounded-md border border-slate-200 p-3">
            <div>
              <p className="text-sm font-semibold text-slate-800">Hero slide content</p>
              <p className="text-xs text-slate-500">
                Optional. Shown beside the product in the “Product reveal” hero style. Empty fields fall back to the hero text in Settings. For that style, upload a transparent PNG as the banner image.
              </p>
            </div>

            <Field label="Small label" name="eyebrow" htmlFor={`${formId}-eyebrow`} error={errors.eyebrow}>
              <TextInput
                id={`${formId}-eyebrow`}
                value={form.eyebrow}
                maxLength={60}
                placeholder="New arrival"
                error={errors.eyebrow}
                onChange={(event) => set('eyebrow', event.target.value)}
              />
            </Field>

            <Field label="Heading" name="heading" htmlFor={`${formId}-heading`} error={errors.heading}>
              <TextInput
                id={`${formId}-heading`}
                value={form.heading}
                maxLength={120}
                error={errors.heading}
                onChange={(event) => set('heading', event.target.value)}
              />
            </Field>

            <Field label="Text" name="text" htmlFor={`${formId}-text`} error={errors.text}>
              <TextArea
                id={`${formId}-text`}
                rows={3}
                maxLength={300}
                showCount
                value={form.text}
                error={errors.text}
                onChange={(event) => set('text', event.target.value)}
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Main button label" name="ctaLabel" htmlFor={`${formId}-cta`} error={errors.ctaLabel}>
                <TextInput
                  id={`${formId}-cta`}
                  value={form.ctaLabel}
                  maxLength={30}
                  placeholder="Shop now"
                  error={errors.ctaLabel}
                  onChange={(event) => set('ctaLabel', event.target.value)}
                />
              </Field>
              <Field label="Main button link" name="ctaUrl" htmlFor={`${formId}-cta-url`} error={errors.ctaUrl}>
                <TextInput
                  id={`${formId}-cta-url`}
                  value={form.ctaUrl}
                  maxLength={255}
                  placeholder="/shop"
                  error={errors.ctaUrl}
                  onChange={(event) => set('ctaUrl', event.target.value)}
                />
              </Field>
              <Field label="Second button label" name="cta2Label" htmlFor={`${formId}-cta2`} error={errors.cta2Label}>
                <TextInput
                  id={`${formId}-cta2`}
                  value={form.cta2Label}
                  maxLength={30}
                  error={errors.cta2Label}
                  onChange={(event) => set('cta2Label', event.target.value)}
                />
              </Field>
              <Field label="Second button link" name="cta2Url" htmlFor={`${formId}-cta2-url`} error={errors.cta2Url}>
                <TextInput
                  id={`${formId}-cta2-url`}
                  value={form.cta2Url}
                  maxLength={255}
                  error={errors.cta2Url}
                  onChange={(event) => set('cta2Url', event.target.value)}
                />
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Background colour 1"
                name="colorA"
                htmlFor={`${formId}-color-a`}
                error={errors.colorA}
                hint="Empty = picked automatically from the image."
              >
                <ColorField
                  id={`${formId}-color-a`}
                  value={form.colorA}
                  autoColor={banner?.autoColorA}
                  error={errors.colorA}
                  onChange={(value) => set('colorA', value)}
                />
              </Field>
              <Field label="Background colour 2" name="colorB" htmlFor={`${formId}-color-b`} error={errors.colorB}>
                <ColorField
                  id={`${formId}-color-b`}
                  value={form.colorB}
                  autoColor={banner?.autoColorB}
                  error={errors.colorB}
                  onChange={(value) => set('colorB', value)}
                />
              </Field>
            </div>
          </div>
        )}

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