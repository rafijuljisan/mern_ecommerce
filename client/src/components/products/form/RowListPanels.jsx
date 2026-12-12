import { useState } from 'react';
import { ArrowDown, ArrowUp, BookOpen, Plus, Trash2 } from 'lucide-react';
import FaqLibraryPicker from '@/components/faq/FaqLibraryPicker';
import { TextArea, TextInput } from '@/components/ui/fields';
import Panel from '@/components/ui/Panel';
import Tag from '@/components/ui/Tag';
import { moveItem, uid } from '@/lib/productModel';

const SPEC_SUGGESTIONS = ['Brand', 'Origin', 'Weight', 'Material', 'Size', 'Colour', 'Shelf life', 'Ingredients'];

function RowTools({ index, count, onMove, onRemove, label }) {
  return (
    <div className="flex shrink-0 items-center gap-0.5">
      <button type="button" onClick={() => onMove(-1)} disabled={index === 0} aria-label={`Move ${label} up`} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30">
        <ArrowUp className="size-3.5" />
      </button>
      <button type="button" onClick={() => onMove(1)} disabled={index === count - 1} aria-label={`Move ${label} down`} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30">
        <ArrowDown className="size-3.5" />
      </button>
      <button type="button" onClick={onRemove} aria-label={`Remove ${label}`} className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600">
        <Trash2 className="size-3.5" />
      </button>
    </div>
  );
}

const AddButton = ({ onClick, children }) => (
  <button
    type="button"
    onClick={onClick}
    className="inline-flex h-7 items-center gap-1.5 rounded border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
  >
    <Plus className="size-3.5" aria-hidden="true" />
    {children}
  </button>
);

/** Key / value rows shown as a specifications table on the product page. */
export function AttributesPanel({ form, errors, update }) {
  const rows = form.attributes;

  const patchRow = (key, patch) => update((current) => ({ attributes: current.attributes.map((row) => (row._k === key ? { ...row, ...patch } : row)) }));

  return (
    <Panel
      title="Specifications"
      name="attributes"
      description="Facts like brand, weight or origin, shown as a table."
      action={<AddButton onClick={() => update((current) => ({ attributes: [...current.attributes, { _k: uid(), key: '', value: '' }] }))}>Add row</AddButton>}
    >
      <datalist id="spec-suggestions">
        {SPEC_SUGGESTIONS.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>

      {rows.length === 0 ? (
        <p className="py-4 text-center text-sm text-slate-500">No specifications yet.</p>
      ) : (
        <ul className="space-y-2">
          {rows.map((row, index) => (
            <li key={row._k} data-field={`attributes.${index}`}>
              <div className="flex items-center gap-2">
                <TextInput size="sm" className="w-40 shrink-0" list="spec-suggestions" aria-label={`Specification ${index + 1} name`} placeholder="Name" maxLength={100} value={row.key} error={errors[`attributes.${index}`]} onChange={(e) => patchRow(row._k, { key: e.target.value })} />
                <TextInput size="sm" className="min-w-0 flex-1" aria-label={`Specification ${index + 1} value`} placeholder="Value" maxLength={255} value={row.value} error={errors[`attributes.${index}`]} onChange={(e) => patchRow(row._k, { value: e.target.value })} />
                <RowTools
                  index={index}
                  count={rows.length}
                  label={`specification ${index + 1}`}
                  onMove={(direction) => update((current) => ({ attributes: moveItem(current.attributes, index, direction) }))}
                  onRemove={() => update((current) => ({ attributes: current.attributes.filter((item) => item._k !== row._k) }))}
                />
              </div>
              {errors[`attributes.${index}`] && <p className="mt-1 text-xs font-medium text-red-600">{errors[`attributes.${index}`]}</p>}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/** Question / answer rows shown on the product page. */
export function FaqsPanel({ form, errors, update }) {
  const rows = form.faqs;
  const [pickerOpen, setPickerOpen] = useState(false);

  // Library entries this product already has, so the picker can mark them as added.
  const libraryIds = new Set(rows.map((row) => row.libraryId).filter(Boolean));

  const importFromLibrary = (entries) =>
    update((current) => {
      const have = new Set(current.faqs.map((row) => row.libraryId).filter(Boolean));
      const fresh = entries.filter((entry) => !have.has(entry.id));
      return {
        faqs: [...current.faqs, ...fresh.map((entry) => ({ _k: uid(), question: entry.question, answer: entry.answer, libraryId: entry.id }))],
      };
    });

  const patchRow = (key, patch) => update((current) => ({ faqs: current.faqs.map((row) => (row._k === key ? { ...row, ...patch } : row)) }));

  return (
    <Panel
      title="FAQs"
      name="faqs"
      description="Answer common questions right on the product page."
      action={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
          >
            <BookOpen className="size-3.5" aria-hidden="true" />
            From library
          </button>
          <AddButton onClick={() => update((current) => ({ faqs: [...current.faqs, { _k: uid(), question: '', answer: '', libraryId: null }] }))}>Add FAQ</AddButton>
        </div>
      }
    >
      {rows.length === 0 ? (
        <p className="py-4 text-center text-sm text-slate-500">No FAQs yet.</p>
      ) : (
        <ul className="space-y-3">
          {rows.map((row, index) => (
            <li key={row._k} data-field={`faqs.${index}`} className="rounded border border-slate-200 bg-slate-50/50 p-3">
              <div className="flex items-start gap-2">
                <span className="mt-2 w-5 shrink-0 text-xs font-bold text-slate-400">{index + 1}.</span>
                <div className="min-w-0 flex-1 space-y-2">
                  {row.libraryId && (
                    <Tag color="indigo" title="Copied from the FAQ library. Editing it here does not change the library.">
                      <BookOpen className="size-3" aria-hidden="true" />
                      From library
                    </Tag>
                  )}
                  <TextInput size="sm" aria-label={`Question ${index + 1}`} placeholder="Question" maxLength={255} value={row.question} error={errors[`faqs.${index}`]} onChange={(e) => patchRow(row._k, { question: e.target.value })} />
                  <TextArea rows={2} aria-label={`Answer ${index + 1}`} placeholder="Answer" maxLength={10000} value={row.answer} error={errors[`faqs.${index}`]} onChange={(e) => patchRow(row._k, { answer: e.target.value })} />
                  {errors[`faqs.${index}`] && <p className="text-xs font-medium text-red-600">{errors[`faqs.${index}`]}</p>}
                </div>
                <RowTools
                  index={index}
                  count={rows.length}
                  label={`FAQ ${index + 1}`}
                  onMove={(direction) => update((current) => ({ faqs: moveItem(current.faqs, index, direction) }))}
                  onRemove={() => update((current) => ({ faqs: current.faqs.filter((item) => item._k !== row._k) }))}
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      {pickerOpen && <FaqLibraryPicker existingIds={libraryIds} onImport={importFromLibrary} onClose={() => setPickerOpen(false)} />}
    </Panel>
  );
}