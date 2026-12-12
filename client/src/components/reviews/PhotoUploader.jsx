import { useRef, useState } from 'react';
import { ImagePlus, Loader2, X } from 'lucide-react';
import { uploadReviewImage } from '@/api/reviews';
import { MAX_REVIEW_PHOTOS } from '@/config/reviews';
import { assetUrl } from '@/lib/assets';
import { parseApiError } from '@/lib/errors';
import { cn } from '@/lib/utils';

const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];
const MAX_MB = 8;

/**
 * Up to five review photos. Files upload as soon as they are chosen; `value` is the list of stored references.
 * `onUploaded(file)` lets the parent remember what is new, so a cancelled form can clean up after itself.
 */
export default function PhotoUploader({ value, onChange, onUploaded, onRemoved, disabled = false }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState('');

  const room = MAX_REVIEW_PHOTOS - value.length - busy;

  const handleFiles = async (list) => {
    const picked = Array.from(list ?? []);
    if (!picked.length) return;

    setError('');
    const problems = [];
    const usable = [];

    for (const file of picked.slice(0, Math.max(0, room))) {
      if (!ACCEPTED.includes(file.type)) problems.push(`${file.name}: use a JPG, PNG, WebP, GIF or AVIF image.`);
      else if (file.size > MAX_MB * 1024 * 1024) problems.push(`${file.name}: must be ${MAX_MB} MB or smaller.`);
      else usable.push(file);
    }
    if (picked.length > room) problems.push(`Only ${MAX_REVIEW_PHOTOS} photos fit in a review.`);

    setBusy((count) => count + usable.length);
    const added = [];

    await Promise.all(
      usable.map(async (file) => {
        try {
          const result = await uploadReviewImage(file, 'reviews');
          added.push(result.file);
          onUploaded?.(result.file);
        } catch (failure) {
          problems.push(`${file.name}: ${parseApiError(failure, 'Upload failed.').message}`);
        } finally {
          setBusy((count) => count - 1);
        }
      })
    );

    if (added.length) onChange([...value, ...added]);
    if (problems.length) setError(problems.join(' '));
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div>
      <ul className="flex flex-wrap gap-2">
        {value.map((file, index) => (
          <li key={file} className="group relative size-20 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
            <img src={assetUrl(file, 'thumb')} alt={`Photo ${index + 1}`} className="size-full object-cover" />
            {!disabled && (
              <button
                type="button"
                onClick={() => {
                  onChange(value.filter((item) => item !== file));
                  onRemoved?.(file);
                }}
                aria-label={`Remove photo ${index + 1}`}
                className="absolute right-1 top-1 rounded-full bg-slate-900/70 p-1 text-white opacity-100 transition hover:bg-red-600 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
              >
                <X className="size-3" />
              </button>
            )}
          </li>
        ))}

        {Array.from({ length: busy }, (_, index) => (
          <li key={`busy-${index}`} className="flex size-20 items-center justify-center rounded-lg border border-dashed border-primary-300 bg-primary-50">
            <Loader2 className="size-5 animate-spin text-primary-600" aria-hidden="true" />
          </li>
        ))}

        {room > 0 && !disabled && (
          <li>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                handleFiles(event.dataTransfer.files);
              }}
              className={cn(
                'flex size-20 flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 text-slate-400 transition',
                'hover:border-primary-400 hover:text-primary-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500'
              )}
            >
              <ImagePlus className="size-5" aria-hidden="true" />
              <span className="text-[11px] font-medium">Add photo</span>
            </button>
          </li>
        )}
      </ul>

      <input ref={inputRef} type="file" multiple accept={ACCEPTED.join(',')} className="hidden" tabIndex={-1} onChange={(event) => handleFiles(event.target.files)} />

      <p className="mt-1.5 text-xs text-slate-500">
        {value.length}/{MAX_REVIEW_PHOTOS} photos · JPG, PNG or WebP, up to {MAX_MB} MB each
      </p>
      {error && (
        <p role="alert" className="mt-1 text-xs font-medium text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
