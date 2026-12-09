import { uploadProductImage } from '@/api/products';
import ImageUpload from '@/components/settings/ImageUpload';
import { Field, TextArea, TextInput } from '@/components/ui/fields';
import Panel from '@/components/ui/Panel';
import { STOREFRONT_URL } from '@/config/app';
import { cn } from '@/lib/utils';

const uploadOgImage = (file) => uploadProductImage(file, 'products');

function host() {
  try {
    return new URL(STOREFRONT_URL).host;
  } catch {
    return STOREFRONT_URL;
  }
}

const counter = (length, ideal) => (
  <span className={cn('text-[11px]', length > ideal ? 'font-semibold text-amber-600' : 'text-slate-400')}>
    {length}/{ideal} recommended
  </span>
);

export default function SeoPanel({ form, errors, update }) {
  const title = form.metaTitle.trim() || form.name.trim() || 'Product title';
  const description = form.metaDescription.trim() || form.shortDescription.trim() || 'Add a meta description to control what search engines show.';

  return (
    <Panel title="Search & sharing (SEO)" description="Leave fields empty to use the product name and short description.">
      <div className="space-y-4">
        <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2.5">
          <p className="truncate text-xs text-slate-600">
            {host()} › shop › {form.slug.trim() || 'product-slug'}
          </p>
          <p className="mt-0.5 truncate text-base font-medium leading-snug text-blue-700">{title}</p>
          <p className="mt-0.5 line-clamp-2 text-sm leading-snug text-slate-600">{description}</p>
        </div>

        <Field label="Meta title" name="metaTitle" htmlFor="p-meta-title" error={errors.metaTitle} action={counter(form.metaTitle.length, 60)}>
          <TextInput id="p-meta-title" value={form.metaTitle} maxLength={255} error={errors.metaTitle} onChange={(e) => update({ metaTitle: e.target.value })} />
        </Field>

        <Field label="Meta description" name="metaDescription" htmlFor="p-meta-desc" error={errors.metaDescription} action={counter(form.metaDescription.length, 160)}>
          <TextArea id="p-meta-desc" rows={2} value={form.metaDescription} error={errors.metaDescription} onChange={(e) => update({ metaDescription: e.target.value })} />
        </Field>

        <Field label="Keywords" name="metaKeywords" htmlFor="p-meta-keywords" error={errors.metaKeywords} hint="Comma separated.">
          <TextInput id="p-meta-keywords" value={form.metaKeywords} error={errors.metaKeywords} onChange={(e) => update({ metaKeywords: e.target.value })} />
        </Field>

        <Field label="Share image" hint="Shown when the product link is shared. Defaults to the main image. Recommended 1200×630 px.">
          <ImageUpload value={form.ogImage} maxMB={4} tile="wide" uploader={uploadOgImage} onChange={(ref) => update({ ogImage: ref })} />
        </Field>
      </div>
    </Panel>
  );
}