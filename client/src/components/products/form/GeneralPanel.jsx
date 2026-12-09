import RichTextEditor from '@/components/editor/RichTextEditor';
import { Field, TextArea, TextInput } from '@/components/ui/fields';
import Panel from '@/components/ui/Panel';

export default function GeneralPanel({ form, errors, update }) {
  return (
    <Panel title="General">
      <div className="space-y-4">
        <Field label="Product name" required name="name" htmlFor="p-name" error={errors.name}>
          <TextInput
            id="p-name"
            value={form.name}
            maxLength={255}
            placeholder="e.g. Premium Loitta Shutki 500g"
            error={errors.name}
            onChange={(event) => update({ name: event.target.value })}
          />
        </Field>

        <Field label="URL slug" name="slug" htmlFor="p-slug" error={errors.slug} hint="Leave empty to generate it from the name.">
          <TextInput
            id="p-slug"
            prefix="/shop/"
            value={form.slug}
            maxLength={255}
            placeholder="auto-generated"
            error={errors.slug}
            onChange={(event) => update({ slug: event.target.value })}
          />
        </Field>

        <Field label="Short description" name="shortDescription" htmlFor="p-short" error={errors.shortDescription} hint="Shown in listings and used as the search snippet when SEO is empty.">
          <TextArea
            id="p-short"
            rows={2}
            maxLength={2000}
            showCount
            value={form.shortDescription}
            error={errors.shortDescription}
            onChange={(event) => update({ shortDescription: event.target.value })}
          />
        </Field>

        <Field label="Description" name="description">
          <RichTextEditor value={form.description} onChange={(html) => update({ description: html })} />
        </Field>
      </div>
    </Panel>
  );
}