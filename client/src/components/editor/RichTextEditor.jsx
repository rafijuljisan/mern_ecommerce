import { useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Underline } from '@tiptap/extension-underline';
import { Link } from '@tiptap/extension-link';
import { Image as ImageExtension } from '@tiptap/extension-image';
import { TextAlign } from '@tiptap/extension-text-align';
import { Highlight } from '@tiptap/extension-highlight';
import { TextStyle, Color } from '@tiptap/extension-text-style';
import { Table, TableRow, TableHeader, TableCell } from '@tiptap/extension-table';
import { Placeholder } from '@tiptap/extension-placeholder';
import { uploadProductImage } from '@/api/products';
import EditorToolbar from '@/components/editor/EditorToolbar';
import { useToast } from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';
import { cn } from '@/lib/utils';

// Built once so the editor keeps stable extension instances.
const EXTENSIONS = [
  // Link and Underline are configured below, so the kit's own copies are switched off.
  StarterKit.configure({ heading: { levels: [2, 3, 4] }, link: false, underline: false }),
  Underline,
  Link.configure({
    openOnClick: false,
    autolink: true,
    linkOnPaste: true,
    HTMLAttributes: { rel: 'noopener noreferrer nofollow', target: '_blank' },
  }),
  // Base64 images (pasted from Word) are rejected: they would bloat the database.
  ImageExtension.configure({ allowBase64: false }),
  TextAlign.configure({ types: ['heading', 'paragraph'] }),
  TextStyle,
  Color,
  Highlight.configure({ multicolor: true }),
  Table.configure({ resizable: true }),
  TableRow,
  TableHeader,
  TableCell,
  Placeholder.configure({ placeholder: 'Describe the product: features, ingredients, usage, delivery notes…' }),
];

const imageFilesOf = (list) => [...(list ?? [])].filter((file) => file.type.startsWith('image/'));

/**
 * Rich text editor storing HTML. Handles pasted content from Word, Google Docs, web pages and Excel;
 * pasted screenshots and dropped image files are uploaded to the server and inserted.
 */
export default function RichTextEditor({ value, onChange, disabled = false, minHeight = 300 }) {
  const toast = useToast();
  const [sourceMode, setSourceMode] = useState(false);
  const [uploading, setUploading] = useState(0);

  const editorRef = useRef(null);
  const uploadRef = useRef(() => {});
  const onChangeRef = useRef(onChange);
  const lastEmitted = useRef(value ?? '');

  useEffect(() => {
    onChangeRef.current = onChange;
  });

  const editor = useEditor({
    extensions: EXTENSIONS,
    content: value || '',
    editable: !disabled,
    shouldRerenderOnTransaction: true,
    editorProps: {
      attributes: { class: 'rich-content px-4 py-3', style: `min-height:${minHeight}px` },

      handlePaste: (_view, event) => {
        const data = event.clipboardData;
        if (!data) return false;

        // Rich content (Word, Excel, web pages) also carries an image preview: let the editor read the HTML.
        const files = imageFilesOf(data.files);
        if (files.length === 0 || data.getData('text/html')) return false;

        event.preventDefault();
        uploadRef.current(files);
        return true;
      },

      handleDrop: (_view, event, _slice, moved) => {
        if (moved) return false;

        const files = imageFilesOf(event.dataTransfer?.files);
        if (files.length === 0) return false;

        event.preventDefault();
        uploadRef.current(files);
        return true;
      },
    },
    onUpdate: ({ editor: instance }) => {
      const html = instance.isEmpty ? '' : instance.getHTML();
      lastEmitted.current = html;
      onChangeRef.current(html);
    },
  });

  editorRef.current = editor;

  uploadRef.current = async (files) => {
    setUploading((count) => count + files.length);

    for (const file of files) {
      try {
        const result = await uploadProductImage(file, 'editor');
        editorRef.current
          ?.chain()
          .focus()
          .setImage({ src: result.urls.large, alt: file.name.replace(/\.[^.]+$/, '') })
          .run();
      } catch (error) {
        toast.error(parseApiError(error, 'Image upload failed.').message);
      } finally {
        setUploading((count) => count - 1);
      }
    }
  };

  // The form changed the value from outside (discard, save, HTML source): follow it.
  useEffect(() => {
    if (!editor) return;
    const next = value ?? '';

    if (next !== lastEmitted.current) {
      editor.commands.setContent(next, { emitUpdate: false });
      lastEmitted.current = next;
    }
  }, [value, editor]);

  useEffect(() => {
    editor?.setEditable(!disabled);
  }, [disabled, editor]);

  const text = editor?.state.doc.textContent ?? '';
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;

  return (
    <div className={cn('overflow-hidden rounded-md border border-slate-300 bg-white focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/20', disabled && 'opacity-60')}>
      <EditorToolbar
        editor={editor}
        disabled={disabled}
        sourceMode={sourceMode}
        onToggleSource={() => setSourceMode((current) => !current)}
        onUploadFiles={(files) => uploadRef.current(imageFilesOf(files))}
      />

      {sourceMode ? (
        <textarea
          value={value ?? ''}
          onChange={(event) => onChange(event.target.value)}
          spellCheck={false}
          aria-label="HTML source"
          className="block w-full resize-y bg-slate-950 px-4 py-3 font-mono text-xs leading-relaxed text-slate-100 focus:outline-none"
          style={{ minHeight }}
        />
      ) : (
        <div
          className="cursor-text"
          onClick={(event) => {
            // Clicking the empty area under the content puts the cursor at the end.
            if (event.target === event.currentTarget) editor?.chain().focus('end').run();
          }}
        >
          <EditorContent editor={editor} />
        </div>
      )}

      <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-3 py-1 text-[11px] text-slate-500">
        <span>{uploading > 0 ? `Uploading ${uploading} image${uploading === 1 ? '' : 's'}…` : 'Paste from Word, Google Docs or a web page; images and tables are kept.'}</span>
        <span>
          {words} words · {text.length} characters
        </span>
      </div>
    </div>
  );
}