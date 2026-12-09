import { useRef, useState } from 'react';
import { ImagePlus, Loader2, Trash2, Upload } from 'lucide-react';
import { uploadSettingImage } from '@/api/settings';
import Button from '@/components/ui/Button';
import { assetUrl } from '@/lib/assets';
import { parseApiError } from '@/lib/errors';
import { cn } from '@/lib/utils';

const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];

const CHECKERBOARD = {
  backgroundImage:
    'linear-gradient(45deg,#e2e8f0 25%,transparent 25%),linear-gradient(-45deg,#e2e8f0 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#e2e8f0 75%),linear-gradient(-45deg,transparent 75%,#e2e8f0 75%)',
  backgroundSize: '12px 12px',
  backgroundPosition: '0 0,0 6px,6px -6px,-6px 0',
};

/** Click or drag-and-drop uploader. `onChange(ref, urls)` is called after a successful upload. */
export default function ImageUpload({ value, onChange, maxMB, tile = 'wide', disabled, id, uploader = uploadSettingImage }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');

  const src = assetUrl(value, 'md');

  const handleFile = async (file) => {
    if (!file) return;
    setError('');

    if (!ACCEPTED.includes(file.type)) {
      setError('Use a JPG, PNG, WebP, GIF or AVIF image.');
      return;
    }
    if (maxMB && file.size > maxMB * 1024 * 1024) {
      setError(`The image must be ${maxMB} MB or smaller.`);
      return;
    }

    setBusy(true);
    try {
      const result = await uploader(file);
      onChange(result.file, result.urls);
    } catch (uploadError) {
      setError(parseApiError(uploadError, 'Upload failed. Please try again.').message);
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const locked = disabled || busy;

  return (
    <div>
      <div className="flex items-center gap-4">
        <button
          type="button"
          id={id}
          disabled={locked}
          onClick={() => inputRef.current?.click()}
          onDragOver={(event) => {
            event.preventDefault();
            if (!locked) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            if (!locked) handleFile(event.dataTransfer.files?.[0]);
          }}
          className={cn(
            'relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-dashed transition',
            'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2',
            'disabled:cursor-not-allowed',
            tile === 'square' ? 'size-24' : 'h-24 w-44',
            dragging ? 'border-primary-500 bg-primary-50' : 'border-slate-300 bg-slate-50 hover:border-primary-400'
          )}
          style={src && !busy ? CHECKERBOARD : undefined}
          aria-label="Choose an image"
        >
          {busy ? (
            <Loader2 className="size-6 animate-spin text-primary-600" aria-hidden="true" />
          ) : src ? (
            <img
              key={src}
              src={src}
              alt=""
              className="size-full object-contain"
              onError={(event) => {
                event.currentTarget.style.display = 'none';
              }}
            />
          ) : (
            <span className="flex flex-col items-center gap-1 text-slate-400">
              <ImagePlus className="size-6" aria-hidden="true" />
              <span className="text-[11px] font-medium">Drop or click</span>
            </span>
          )}
        </button>

        <div className="flex flex-col items-start gap-2">
          <Button variant="secondary" size="sm" disabled={locked} onClick={() => inputRef.current?.click()}>
            <Upload className="size-4" aria-hidden="true" />
            {value ? 'Replace' : 'Upload'}
          </Button>

          {value && (
            <button
              type="button"
              disabled={locked}
              onClick={() => onChange('', null)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 transition hover:text-red-700 disabled:opacity-50"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              Remove
            </button>
          )}

          <p className="text-[11px] text-slate-400">{maxMB ? `Max ${maxMB} MB` : 'JPG, PNG or WebP'}</p>
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED.join(',')}
        className="hidden"
        tabIndex={-1}
        onChange={(event) => handleFile(event.target.files?.[0])}
      />

      {error && (
        <p role="alert" className="mt-2 text-xs font-medium text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}