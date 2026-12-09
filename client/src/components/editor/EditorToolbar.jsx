import { useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Baseline,
  Bold,
  Code2,
  Highlighter,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Table as TableIcon,
  Underline,
  Undo2,
  Unlink,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const COLORS = [
  '#000000', '#475569', '#dc2626', '#ea580c', '#d97706', '#16a34a',
  '#0891b2', '#2563eb', '#7c3aed', '#db2777', '#ffffff', '#fecaca',
  '#fed7aa', '#fef08a', '#bbf7d0', '#bae6fd', '#c7d2fe', '#fbcfe8',
];

/** Keeps the editor selection while a toolbar button is clicked. */
const keepSelection = (event) => event.preventDefault();

function Btn({ onClick, active = false, disabled = false, label, children, className }) {
  return (
    <button
      type="button"
      onMouseDown={keepSelection}
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={cn(
        'relative inline-flex size-7 shrink-0 items-center justify-center rounded text-slate-600 transition',
        'hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-40',
        active && 'bg-primary-100 text-primary-700 hover:bg-primary-100',
        className
      )}
    >
      {children}
    </button>
  );
}

const Divider = () => <span className="mx-1 h-5 w-px shrink-0 bg-slate-200" aria-hidden="true" />;

function ColorMenu({ icon: Icon, label, current, disabled, onPick, onClear }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const onDown = (event) => {
      if (ref.current && !ref.current.contains(event.target)) setOpen(false);
    };

    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <Btn label={label} disabled={disabled} active={open} onClick={() => setOpen((value) => !value)}>
        <Icon className="size-4" aria-hidden="true" />
        <span className="absolute inset-x-1.5 bottom-0.5 h-0.5 rounded" style={{ background: current || '#94a3b8' }} />
      </Btn>

      {open && (
        <div className="absolute left-0 top-8 z-30 w-48 rounded-md border border-slate-200 bg-white p-2 shadow-lg">
          <div className="grid grid-cols-6 gap-1.5">
            {COLORS.map((color) => (
              <button
                key={color}
                type="button"
                onMouseDown={keepSelection}
                onClick={() => {
                  onPick(color);
                  setOpen(false);
                }}
                aria-label={`${label} ${color}`}
                className="size-6 rounded border border-slate-300 transition hover:scale-110"
                style={{ background: color }}
              />
            ))}
          </div>

          <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
            <label className="flex items-center gap-1.5 text-xs text-slate-600">
              Custom
              <input
                type="color"
                value={/^#[0-9a-f]{6}$/i.test(current ?? '') ? current : '#000000'}
                onChange={(event) => onPick(event.target.value)}
                className="size-6 cursor-pointer rounded border border-slate-300 p-0"
              />
            </label>
            <button
              type="button"
              onMouseDown={keepSelection}
              onClick={() => {
                onClear();
                setOpen(false);
              }}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Reset
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const normaliseUrl = (value) => {
  const trimmed = value.trim();
  if (!trimmed) return '';
  return /^(https?:\/\/|mailto:|tel:|\/|#)/i.test(trimmed) ? trimmed : `https://${trimmed}`;
};

const TABLE_ACTIONS = [
  ['Row above', (c) => c.addRowBefore()],
  ['Row below', (c) => c.addRowAfter()],
  ['Delete row', (c) => c.deleteRow()],
  ['Column left', (c) => c.addColumnBefore()],
  ['Column right', (c) => c.addColumnAfter()],
  ['Delete column', (c) => c.deleteColumn()],
  ['Header row', (c) => c.toggleHeaderRow()],
  ['Merge / split', (c) => c.mergeOrSplit()],
  ['Delete table', (c) => c.deleteTable()],
];

export default function EditorToolbar({ editor, disabled, sourceMode, onToggleSource, onUploadFiles }) {
  const [panel, setPanel] = useState(null); // null | 'link' | 'image'
  const [url, setUrl] = useState('');
  const fileRef = useRef(null);

  if (!editor) return null;

  const off = disabled || sourceMode;
  const run = (build) => build(editor.chain().focus()).run();

  const block = [2, 3, 4].map((level) => (editor.isActive('heading', { level }) ? `h${level}` : null)).find(Boolean) ?? 'p';

  const openPanel = (name) => {
    setUrl(name === 'link' ? editor.getAttributes('link').href ?? '' : '');
    setPanel(name);
  };

  const submitPanel = (event) => {
    event.preventDefault();
    const href = normaliseUrl(url);

    if (panel === 'link') {
      const chain = editor.chain().focus().extendMarkRange('link');
      (href ? chain.setLink({ href }) : chain.unsetLink()).run();
    } else if (panel === 'image' && href) {
      editor.chain().focus().setImage({ src: href }).run();
    }

    setPanel(null);
  };

  const align = (value) => run((chain) => chain.setTextAlign(value));

  return (
    <div className="border-b border-slate-200 bg-slate-50">
      <div className="flex flex-wrap items-center gap-0.5 px-1.5 py-1">
        <Btn label="Undo" disabled={off || !editor.can().undo()} onClick={() => run((c) => c.undo())}>
          <Undo2 className="size-4" />
        </Btn>
        <Btn label="Redo" disabled={off || !editor.can().redo()} onClick={() => run((c) => c.redo())}>
          <Redo2 className="size-4" />
        </Btn>

        <Divider />

        <select
          aria-label="Text style"
          disabled={off}
          value={block}
          onChange={(event) => {
            const value = event.target.value;
            const chain = editor.chain().focus();
            (value === 'p' ? chain.setParagraph() : chain.setHeading({ level: Number(value.slice(1)) })).run();
          }}
          className="h-7 rounded border border-slate-200 bg-white px-1.5 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-500/30 disabled:opacity-40"
        >
          <option value="p">Paragraph</option>
          <option value="h2">Heading 1</option>
          <option value="h3">Heading 2</option>
          <option value="h4">Heading 3</option>
        </select>

        <Divider />

        <Btn label="Bold" active={editor.isActive('bold')} disabled={off} onClick={() => run((c) => c.toggleBold())}>
          <Bold className="size-4" />
        </Btn>
        <Btn label="Italic" active={editor.isActive('italic')} disabled={off} onClick={() => run((c) => c.toggleItalic())}>
          <Italic className="size-4" />
        </Btn>
        <Btn label="Underline" active={editor.isActive('underline')} disabled={off} onClick={() => run((c) => c.toggleUnderline())}>
          <Underline className="size-4" />
        </Btn>
        <Btn label="Strikethrough" active={editor.isActive('strike')} disabled={off} onClick={() => run((c) => c.toggleStrike())}>
          <Strikethrough className="size-4" />
        </Btn>

        <ColorMenu
          icon={Baseline}
          label="Text colour"
          disabled={off}
          current={editor.getAttributes('textStyle').color}
          onPick={(color) => run((c) => c.setColor(color))}
          onClear={() => run((c) => c.unsetColor())}
        />
        <ColorMenu
          icon={Highlighter}
          label="Highlight"
          disabled={off}
          current={editor.getAttributes('highlight').color}
          onPick={(color) => run((c) => c.setHighlight({ color }))}
          onClear={() => run((c) => c.unsetHighlight())}
        />

        <Divider />

        <Btn label="Align left" active={editor.isActive({ textAlign: 'left' })} disabled={off} onClick={() => align('left')}>
          <AlignLeft className="size-4" />
        </Btn>
        <Btn label="Align centre" active={editor.isActive({ textAlign: 'center' })} disabled={off} onClick={() => align('center')}>
          <AlignCenter className="size-4" />
        </Btn>
        <Btn label="Align right" active={editor.isActive({ textAlign: 'right' })} disabled={off} onClick={() => align('right')}>
          <AlignRight className="size-4" />
        </Btn>
        <Btn label="Justify" active={editor.isActive({ textAlign: 'justify' })} disabled={off} onClick={() => align('justify')}>
          <AlignJustify className="size-4" />
        </Btn>

        <Divider />

        <Btn label="Bullet list" active={editor.isActive('bulletList')} disabled={off} onClick={() => run((c) => c.toggleBulletList())}>
          <List className="size-4" />
        </Btn>
        <Btn label="Numbered list" active={editor.isActive('orderedList')} disabled={off} onClick={() => run((c) => c.toggleOrderedList())}>
          <ListOrdered className="size-4" />
        </Btn>
        <Btn label="Quote" active={editor.isActive('blockquote')} disabled={off} onClick={() => run((c) => c.toggleBlockquote())}>
          <Quote className="size-4" />
        </Btn>
        <Btn label="Divider line" disabled={off} onClick={() => run((c) => c.setHorizontalRule())}>
          <Minus className="size-4" />
        </Btn>

        <Divider />

        <Btn label="Link" active={editor.isActive('link') || panel === 'link'} disabled={off} onClick={() => openPanel('link')}>
          <Link2 className="size-4" />
        </Btn>
        {editor.isActive('link') && (
          <Btn label="Remove link" disabled={off} onClick={() => run((c) => c.extendMarkRange('link').unsetLink())}>
            <Unlink className="size-4" />
          </Btn>
        )}
        <Btn label="Image" active={panel === 'image'} disabled={off} onClick={() => openPanel('image')}>
          <ImagePlus className="size-4" />
        </Btn>
        <Btn
          label="Insert table"
          active={editor.isActive('table')}
          disabled={off}
          onClick={() => run((c) => c.insertTable({ rows: 3, cols: 3, withHeaderRow: true }))}
        >
          <TableIcon className="size-4" />
        </Btn>

        <Divider />

        <Btn label="Clear formatting" disabled={off} onClick={() => run((c) => c.clearNodes().unsetAllMarks())}>
          <RemoveFormatting className="size-4" />
        </Btn>
        <Btn label="HTML source" active={sourceMode} disabled={disabled} onClick={onToggleSource}>
          <Code2 className="size-4" />
        </Btn>
      </div>

      {panel && !off && (
        <form onSubmit={submitPanel} className="flex flex-wrap items-center gap-2 border-t border-slate-200 bg-white px-2 py-1.5">
          <span className="text-xs font-semibold text-slate-600">{panel === 'link' ? 'Link URL' : 'Image URL'}</span>
          <input
            autoFocus
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder={panel === 'link' ? 'https://example.com (empty removes the link)' : 'https://…/image.jpg'}
            className="h-7 min-w-[14rem] flex-1 rounded border border-slate-300 px-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
          />
          <button type="submit" className="h-7 rounded bg-primary-600 px-3 text-xs font-semibold text-white hover:bg-primary-700">
            Apply
          </button>
          {panel === 'image' && (
            <>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(event) => {
                  onUploadFiles([...event.target.files]);
                  event.target.value = '';
                  setPanel(null);
                }}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="h-7 rounded border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Upload from computer
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setPanel(null)}
            aria-label="Close"
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="size-4" />
          </button>
        </form>
      )}

      {editor.isActive('table') && !off && (
        <div className="flex flex-wrap items-center gap-1 border-t border-slate-200 bg-white px-2 py-1.5">
          <span className="mr-1 text-xs font-semibold text-slate-600">Table</span>
          {TABLE_ACTIONS.map(([label, action]) => (
            <button
              key={label}
              type="button"
              onMouseDown={keepSelection}
              onClick={() => run(action)}
              className={cn(
                'h-6 rounded border px-2 text-[11px] font-semibold transition',
                label === 'Delete table' || label.startsWith('Delete')
                  ? 'border-red-200 text-red-600 hover:bg-red-50'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-100'
              )}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}