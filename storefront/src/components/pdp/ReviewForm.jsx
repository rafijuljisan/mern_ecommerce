import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { ImagePlus, Star, X } from 'lucide-react';
import { submitProductReview } from '@/api/catalog';
import { cn } from '@/lib/utils';

const MAX_PHOTOS = 5;

function StarInput({ value, onChange, invalid }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;

  return (
    <div className={cn('pdp-starinput', invalid && 'is-invalid')} role="radiogroup" aria-label="Your rating" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          role="radio"
          aria-checked={value === star}
          aria-label={`${star} ${star === 1 ? 'star' : 'stars'}`}
          onMouseEnter={() => setHover(star)}
          onClick={() => onChange(star)}
        >
          <Star className={cn('size-7', star <= shown ? 'fill-warn text-warn' : 'text-line-strong')} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}

/** Server validation arrives as { message, errors: [{ field, message }] }. */
function readErrors(error) {
  const data = error?.response?.data;
  const fields = {};
  if (Array.isArray(data?.errors)) data.errors.forEach((item) => item?.field && (fields[item.field] = item.message));

  const message = data?.message || (error?.response ? 'Your review could not be sent.' : 'Network problem. Please check your connection and try again.');
  return { fields, message };
}

export default function ReviewForm({ product, onClose }) {
  const [form, setForm] = useState({ reviewerName: '', reviewerEmail: '', rating: 0, title: '', body: '', website: '' });
  const [photos, setPhotos] = useState([]); // { file, url }
  const [problems, setProblems] = useState({ fields: {}, message: '' });
  const photosRef = useRef(photos);

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  // Preview URLs are released when the form closes.
  useEffect(() => () => photosRef.current.forEach((photo) => URL.revokeObjectURL(photo.url)), []);

  const mutation = useMutation({
    mutationFn: (payload) => submitProductReview(product.slug, payload),
    onError: (error) => setProblems(readErrors(error)),
  });

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const addPhotos = (event) => {
    const picked = [...event.target.files].filter((file) => file.type.startsWith('image/'));
    event.target.value = '';

    setPhotos((current) => {
      const room = MAX_PHOTOS - current.length;
      const added = picked.slice(0, Math.max(0, room)).map((file) => ({ file, url: URL.createObjectURL(file) }));
      return [...current, ...added];
    });
  };

  const removePhoto = (url) => {
    URL.revokeObjectURL(url);
    setPhotos((current) => current.filter((photo) => photo.url !== url));
  };

  const submit = (event) => {
    event.preventDefault();

    if (!form.rating) {
      setProblems({ fields: { rating: 'Choose a star rating' }, message: '' });
      return;
    }
    setProblems({ fields: {}, message: '' });

    const payload = new FormData();
    Object.entries(form).forEach(([key, value]) => payload.append(key, key === 'rating' ? String(value) : value));
    photos.forEach((photo) => payload.append('files', photo.file));
    mutation.mutate(payload);
  };

  if (mutation.isSuccess) {
    return (
      <div className="pdp-reviewform pdp-reviewform--done" role="status">
        <p>{mutation.data?.message || 'Thank you! Your review will appear once it has been approved.'}</p>
        <button type="button" className="sf-btn sf-btn--ghost sf-btn--sm" onClick={onClose}>
          Close
        </button>
      </div>
    );
  }

  return (
    <form className="pdp-reviewform" onSubmit={submit} noValidate>
      <div>
        <span className="pdp-label">Your rating</span>
        <StarInput value={form.rating} onChange={(rating) => setForm((current) => ({ ...current, rating }))} invalid={Boolean(problems.fields.rating)} />
        {problems.fields.rating && <p className="pdp-error">{problems.fields.rating}</p>}
      </div>

      <div className="pdp-reviewform__row">
        <label className="pdp-field">
          <span className="pdp-label">Name</span>
          <input value={form.reviewerName} onChange={set('reviewerName')} maxLength={100} autoComplete="name" />
          {problems.fields.reviewerName && <small className="pdp-error">{problems.fields.reviewerName}</small>}
        </label>
        <label className="pdp-field">
          <span className="pdp-label">Email (optional, never shown)</span>
          <input type="email" value={form.reviewerEmail} onChange={set('reviewerEmail')} maxLength={150} autoComplete="email" />
          {problems.fields.reviewerEmail && <small className="pdp-error">{problems.fields.reviewerEmail}</small>}
        </label>
      </div>

      <label className="pdp-field">
        <span className="pdp-label">Title (optional)</span>
        <input value={form.title} onChange={set('title')} maxLength={150} />
      </label>

      <label className="pdp-field">
        <span className="pdp-label">Your review</span>
        <textarea rows={4} value={form.body} onChange={set('body')} maxLength={2000} />
        {problems.fields.body && <small className="pdp-error">{problems.fields.body}</small>}
      </label>

      {/* Honeypot: people never see it, bots fill it in. */}
      <input className="pdp-hp" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={form.website} onChange={set('website')} />

      <div>
        <span className="pdp-label">Photos (up to {MAX_PHOTOS})</span>
        <div className="pdp-photos">
          {photos.map((photo) => (
            <span key={photo.url} className="pdp-photos__item">
              <img src={photo.url} alt="" width="64" height="64" />
              <button type="button" onClick={() => removePhoto(photo.url)} aria-label="Remove photo">
                <X className="size-3" aria-hidden="true" />
              </button>
            </span>
          ))}
          {photos.length < MAX_PHOTOS && (
            <label className="pdp-photos__add">
              <ImagePlus className="size-5" aria-hidden="true" />
              <span className="sr-only">Add photos</span>
              <input type="file" accept="image/*" multiple onChange={addPhotos} />
            </label>
          )}
        </div>
      </div>

      {problems.message && (
        <p className="pdp-error" role="alert">
          {problems.message}
        </p>
      )}

      <div className="pdp-reviewform__actions">
        <button type="submit" className="sf-btn sf-btn--primary sf-btn--sm" disabled={mutation.isPending}>
          {mutation.isPending ? 'Sending…' : 'Submit review'}
        </button>
        <button type="button" className="sf-btn sf-btn--ghost sf-btn--sm" onClick={onClose} disabled={mutation.isPending}>
          Cancel
        </button>
      </div>
    </form>
  );
}
