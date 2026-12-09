import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Sparkles, Trash2 } from 'lucide-react';
import { checkSku } from '@/api/products';
import { Checkbox, SelectInput, TextInput } from '@/components/ui/fields';
import Panel from '@/components/ui/Panel';
import { assetUrl } from '@/lib/assets';
import { blankVariant, moveItem } from '@/lib/productModel';

const HEAD = ['', 'Image', 'SKU', 'Option', 'Value', 'Title', 'Price ±', 'Override', 'Stock', 'Track', ''];

export default function VariantsPanel({ form, errors, update, productId }) {
  const { variants, images } = form;
  const [skuStatus, setSkuStatus] = useState({});
  const [gen, setGen] = useState({ name: '', values: '', prefix: '' });
  const [genError, setGenError] = useState('');

  const patchRow = (key, patch) => update((current) => ({ variants: current.variants.map((row) => (row._k === key ? { ...row, ...patch } : row)) }));
  const remove = (key) => update((current) => ({ variants: current.variants.filter((row) => row._k !== key) }));
  const move = (index, direction) => update((current) => ({ variants: moveItem(current.variants, index, direction) }));
  const addBlank = () => update((current) => ({ variants: [...current.variants, blankVariant(current.variants.at(-1)?.attributeName ?? '')] }));

  const generate = () => {
    const name = gen.name.trim();
    const values = [...new Set(gen.values.split(/[,\n]/).map((value) => value.trim()).filter(Boolean))];

    if (!name || values.length === 0) {
      setGenError('Enter an option name and at least one value.');
      return;
    }

    setGenError('');

    update((current) => {
      const taken = new Set(current.variants.map((row) => row.sku.trim().toLowerCase()));
      const prefix = (gen.prefix.trim() || 'SKU').toUpperCase();
      const rows = [];

      values.forEach((value) => {
        const exists = current.variants.some(
          (row) => row.attributeName.trim().toLowerCase() === name.toLowerCase() && row.attributeValue.trim().toLowerCase() === value.toLowerCase()
        );
        if (exists) return;

        const code = value.toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-+|-+$/g, '') || String(current.variants.length + rows.length + 1);
        let sku = `${prefix}-${code}`;
        let n = 1;
        while (taken.has(sku.toLowerCase())) {
          n += 1;
          sku = `${prefix}-${code}-${n}`;
        }
        taken.add(sku.toLowerCase());

        rows.push({ ...blankVariant(name), sku, attributeValue: value });
      });

      return { variants: [...current.variants, ...rows] };
    });

    setGen((current) => ({ ...current, values: '' }));
  };

  const verifySku = async (row) => {
    const sku = row.sku.trim();
    if (!sku) return;

    try {
      const result = await checkSku({ sku, ...(productId ? { excludeProductId: productId } : {}) });
      setSkuStatus((current) => ({ ...current, [row._k]: { sku, ...result } }));
    } catch {
      // The server checks again on save; a failed hint is not worth interrupting the editor.
    }
  };

  const messages = Object.entries(errors)
    .filter(([key]) => key.startsWith('variants'))
    .map(([key, message]) => {
      const row = key.match(/^variants\.(\d+)/);
      return row ? `Row ${Number(row[1]) + 1}: ${message}` : message;
    });

  const imageOptions = [{ value: '', label: 'None' }, ...images.map((image, index) => ({ value: image.file, label: `Image ${index + 1}` }))];

  return (
    <Panel
      title="Variants"
      name="variants"
      flush
      description="Sizes, colours or weights with their own SKU, price and stock. Each row is one option."
      action={
        <button
          type="button"
          onClick={addBlank}
          className="inline-flex h-7 items-center gap-1.5 rounded border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          <Plus className="size-3.5" aria-hidden="true" />
          Add variant
        </button>
      }
    >
      <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-3">
        <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <Sparkles className="size-3.5 text-primary-600" aria-hidden="true" />
          Quick add from values
        </p>
        <div className="flex flex-wrap items-start gap-2">
          <TextInput size="sm" className="w-32" aria-label="Option name" placeholder="Option, e.g. Size" value={gen.name} onChange={(e) => setGen({ ...gen, name: e.target.value })} />
          <TextInput size="sm" className="min-w-[12rem] flex-1" aria-label="Values" placeholder="Values, comma separated: 250g, 500g, 1kg" value={gen.values} onChange={(e) => setGen({ ...gen, values: e.target.value })} />
          <TextInput size="sm" className="w-32" aria-label="SKU prefix" placeholder="SKU prefix" value={gen.prefix} onChange={(e) => setGen({ ...gen, prefix: e.target.value })} />
          <button type="button" onClick={generate} className="h-8 rounded bg-primary-600 px-3 text-xs font-semibold text-white transition hover:bg-primary-700">
            Add rows
          </button>
        </div>
        {genError && <p className="mt-1.5 text-xs font-medium text-red-600">{genError}</p>}
      </div>

      {variants.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-slate-500">No variants. This product is sold as a single item.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50">
              <tr>
                {HEAD.map((label, index) => (
                  <th key={`${label}-${index}`} scope="col" className="whitespace-nowrap px-2 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {variants.map((row, index) => {
                const err = (field) => errors[`variants.${index}.${field}`];
                const status = skuStatus[row._k];
                const taken = status && status.sku === row.sku.trim() && status.available === false;
                const thumb = images.find((image) => image.file === row.imageFile)?.file;

                return (
                  <tr key={row._k} data-field={`variants.${index}`} className="align-top">
                    <td className="px-2 py-1.5 text-xs font-semibold text-slate-400">{index + 1}</td>

                    <td className="px-2 py-1.5">
                      <div className="flex items-center gap-1.5">
                        <span className="size-8 shrink-0 overflow-hidden rounded border border-slate-200 bg-slate-50">
                          {thumb && <img src={assetUrl(thumb, 'thumb')} alt="" className="size-full object-cover" />}
                        </span>
                        <SelectInput size="sm" className="w-24" aria-label={`Image for variant ${index + 1}`} options={imageOptions} value={row.imageFile} onChange={(e) => patchRow(row._k, { imageFile: e.target.value })} />
                      </div>
                    </td>

                    <td className="px-2 py-1.5">
                      <TextInput
                        size="sm"
                        className="w-36"
                        aria-label={`SKU for variant ${index + 1}`}
                        value={row.sku}
                        maxLength={100}
                        error={err('sku') || taken}
                        onChange={(e) => patchRow(row._k, { sku: e.target.value })}
                        onBlur={() => verifySku(row)}
                        inputClassName="font-mono"
                      />
                      {taken && <p className="mt-0.5 max-w-[9rem] text-[11px] font-medium text-red-600">Used by “{status.usedBy}”</p>}
                    </td>

                    <td className="px-2 py-1.5">
                      <TextInput size="sm" className="w-28" aria-label={`Option name for variant ${index + 1}`} value={row.attributeName} maxLength={100} error={err('attributeName')} onChange={(e) => patchRow(row._k, { attributeName: e.target.value })} />
                    </td>
                    <td className="px-2 py-1.5">
                      <TextInput size="sm" className="w-28" aria-label={`Option value for variant ${index + 1}`} value={row.attributeValue} maxLength={255} error={err('attributeValue')} onChange={(e) => patchRow(row._k, { attributeValue: e.target.value })} />
                    </td>
                    <td className="px-2 py-1.5">
                      <TextInput size="sm" className="w-32" aria-label={`Title for variant ${index + 1}`} value={row.title} maxLength={255} onChange={(e) => patchRow(row._k, { title: e.target.value })} />
                    </td>
                    <td className="px-2 py-1.5">
                      <TextInput size="sm" className="w-24" type="number" step="0.01" aria-label={`Price adjustment for variant ${index + 1}`} value={row.priceAdjustment} error={err('priceAdjustment')} onChange={(e) => patchRow(row._k, { priceAdjustment: e.target.value })} />
                    </td>
                    <td className="px-2 py-1.5">
                      <TextInput size="sm" className="w-24" type="number" min="0" step="0.01" placeholder="—" aria-label={`Price override for variant ${index + 1}`} value={row.priceOverride} error={err('priceOverride')} onChange={(e) => patchRow(row._k, { priceOverride: e.target.value })} />
                    </td>
                    <td className="px-2 py-1.5">
                      <TextInput size="sm" className="w-20" type="number" step="1" aria-label={`Stock for variant ${index + 1}`} value={row.stockQuantity} error={err('stockQuantity')} onChange={(e) => patchRow(row._k, { stockQuantity: e.target.value })} />
                    </td>
                    <td className="px-2 py-2 text-center">
                      <Checkbox aria-label={`Track stock for variant ${index + 1}`} checked={row.trackStock} onChange={(e) => patchRow(row._k, { trackStock: e.target.checked })} />
                    </td>

                    <td className="px-2 py-1.5">
                      <div className="flex items-center gap-0.5">
                        <button type="button" onClick={() => move(index, -1)} disabled={index === 0} aria-label="Move up" className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30">
                          <ArrowUp className="size-3.5" />
                        </button>
                        <button type="button" onClick={() => move(index, 1)} disabled={index === variants.length - 1} aria-label="Move down" className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30">
                          <ArrowDown className="size-3.5" />
                        </button>
                        <button type="button" onClick={() => remove(row._k)} aria-label={`Remove variant ${index + 1}`} className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600">
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="space-y-1 border-t border-slate-100 px-4 py-2.5">
        <p className="text-xs text-slate-500">
          <b>Price ±</b> adds to (or subtracts from) the product price. <b>Override</b> replaces it completely. A live flash sale beats both.
        </p>
        {messages.length > 0 && (
          <ul className="space-y-0.5">
            {messages.slice(0, 6).map((message) => (
              <li key={message} className="text-xs font-medium text-red-600">
                {message}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Panel>
  );
}