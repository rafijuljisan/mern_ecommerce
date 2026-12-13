import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ImagePlus, Loader2, Star, X } from 'lucide-react';
import { submitProductReview } from '@/api/catalog';
import useToast from '@/hooks/useToast';
import { cn } from '@/lib/utils';

const MAX_PHOTOS = 5;
const MAX_MB = 5;

const inputClass =
  'w-full rounded-control border border-line-strong bg-surface px-4 py-3 text-ink placeholder:text-ink-faint focus:border-accent focus:outline-none';

function Field({ label, error, children, hint }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-semibold">{label}</span>
      {children}
      {hint && !error && <span className="block text-xs text-ink-faint">{hint}</span>}
      {error && <span className="block text-xs font-semibold text-danger">{error}</span>}
    </label>
  );
}

/** Review form: stars, name, optional email, title, text and up to 5 photos. The review appears after admin approval. */
export default function ReviewForm({ slug, onDone }) {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [form, setForm] = useState({ reviewerName: '', reviewerEmail: '', title: '', body: '', website: '' });
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [files, setFiles] = useState([]);
  const [errors, setErrors] = useState({});

  const previews = useMemo(() => files.map((file) => URL.createObjectURL(file)), [files]);
  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews]);

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const addFiles = (event) => {
    const picked = [...event.target.files];
    event.target.value = '';

    const tooBig = picked.find((file) => file.size > MAX_MB * 1024 * 1024);
    if (tooBig) return setErrors((current) => ({ ...current, photos: `Each photo must be under ${MAX_MB} MB.` }));

    setErrors((current) => ({ ...current, photos: undefined }));
    setFiles((current) => [...current, ...picked].slice(0, MAX_PHOTOS));
  };

  const mutation = useMutation({
    mutationFn: (data) => submitProductReview(slug, data),
    onSuccess: (result) => {
      toast.success(result?.message ?? 'Thank you! Your review will appear once it has been approved.');
      queryClient.invalidateQueries({ queryKey: ['reviews', slug] });
      onDone();
    },
    onError: (error) => {
      const list = error.response?.data?.errors;
      if (Array.isArray(list) && list.length) {
        setErrors(Object.fromEntries(list.map((item) => [item.field, item.message])));
      } else {
        toast.error(error.response?.data?.message ?? 'Could not send your review. Please try again.');
      }
    },
  });

  const submit = (event) => {
    event.preventDefault();

    const found = {};
    if (!rating) found.rating = 'Please choose a star rating.';
    if (!form.reviewerName.trim()) found.reviewerName = 'Please enter your name.';
    if (!form.body.trim()) found.body = 'Please write a few words about the product.';
    setErrors(found);
    if (Object.keys(found).length) return;

    const data = new FormData();
    data.append('rating', String(rating));
    Object.entries(form).forEach(([key, value]) => value && data.append(key, value.trim()));
    files.forEach((file) => data.append('files', file));
    mutation.mutate(data);
  };

  return (
    <form onSubmit={submit} className="sf-panel space-y-5 p-5 sm:p-6" noValidate>
      <h3 className="text-lg">Write a review</h3>

      <div>
        <p className="mb-1.5 text-sm font-semibold">Your rating</p>
        <div className="flex gap-1" role="radiogroup" aria-label="Rating" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={rating === value}
              aria-label={`${value} star${value > 1 ? 's' : ''}`}
              onMouseEnter={() => setHover(value)}
              onClick={() => setRating(value)}
              className="rounded p-0.5 transition-transform hover:scale-110"
            >
              <Star className={cn('size-8', (hover || rating) >= value ? 'fill-warn text-warn' : 'text-line-strong')} aria-hidden="true" />
            </button>
          ))}
        </div>
        {errors.rating && <p className="mt-1 text-xs font-semibold text-danger">{errors.rating}</p>}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Your name" error={errors.reviewerName}>
          <input value={form.reviewerName} onChange={set('reviewerName')} maxLength={100} autoComplete="name" className={inputClass} />
        </Field>
        <Field label="Email (optional)" error={errors.reviewerEmail} hint="Never shown publicly.">
          <input type="email" value={form.reviewerEmail} onChange={set('reviewerEmail')} maxLength={150} autoComplete="email" className={inputClass} />
        </Field>
      </div>

      <Field label="Title (optional)" error={errors.title}>
        <input value={form.title} onChange={set('title')} maxLength={150} className={inputClass} />
      </Field>

      <Field label="Your review" error={errors.body}>
        <textarea value={form.body} onChange={set('body')} maxLength={2000} rows={5} className={cn(inputClass, 'resize-y')} />
      </Field>

      <div>
        <p className="mb-1.5 text-sm font-semibold">Photos (optional)</p>
        <div className="flex flex-wrap gap-2.5">
          {previews.map((url, index) => (
            <span key={url} className="relative size-20 overflow-hidden rounded-control border border-line">
              <img src={url} alt="" className="size-full object-cover" />
              <button
                type="button"
                onClick={() => setFiles((current) => current.filter((_, position) => position !== index))}
                aria-label="Remove photo"
                className="absolute right-1 top-1 inline-flex size-5 items-center justify-center rounded-full bg-black/70 text-white"
              >
                <X className="size-3" aria-hidden="true" />
              </button>
            </span>
          ))}
          {files.length < MAX_PHOTOS && (
            <label className="flex size-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-control border border-dashed border-line-strong text-xs font-semibold text-ink-soft transition-colors hover:border-accent hover:text-accent-ink">
              <ImagePlus className="size-5" aria-hidden="true" />
              Add
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={addFiles} className="sr-only" />
            </label>
          )}
        </div>
        {errors.photos && <p className="mt-1 text-xs font-semibold text-danger">{errors.photos}</p>}
      </div>

      {/* Honeypot: invisible to people, tempting to bots. */}
      <input type="text" name="website" value={form.website} onChange={set('website')} tabIndex={-1} autoComplete="off" aria-hidden="true" className="sr-only" />

      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={mutation.isPending} className="sf-btn sf-btn--primary">
          {mutation.isPending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          Submit review
        </button>
        <button type="button" onClick={onDone} className="sf-btn sf-btn--ghost">
          Cancel
        </button>
      </div>
    </form>
  );
}