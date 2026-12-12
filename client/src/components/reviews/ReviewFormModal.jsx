import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { REVIEWS_KEY, createReview, deleteUploadedImage, updateReview, uploadReviewImage } from '@/api/reviews';
import PhotoUploader from '@/components/reviews/PhotoUploader';
import ProductSelect from '@/components/reviews/ProductSelect';
import { StarInput } from '@/components/reviews/StarRating';
import ImageUpload from '@/components/settings/ImageUpload';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import { Field, TextArea, TextInput, ToggleRow } from '@/components/ui/fields';
import { REVIEW_BODY_MAX, REVIEW_NAME_MAX, REVIEW_TITLE_MAX } from '@/config/reviews';
import { useRecordForm } from '@/hooks/useRecordForm';

function validate(form) {
  const errors = {};

  if (!form.product) errors.productId = 'Choose the product this review is for';
  if (!form.reviewerName.trim()) errors.reviewerName = 'Enter the reviewer’s name';
  else if (form.reviewerName.trim().length > REVIEW_NAME_MAX) errors.reviewerName = 'The name is too long';
  if (!form.rating) errors.rating = 'Choose a star rating';
  if (form.title.trim().length > REVIEW_TITLE_MAX) errors.title = `Keep the title under ${REVIEW_TITLE_MAX} characters`;
  if (!form.body.trim()) errors.body = 'Write the review text';
  else if (form.body.trim().length > REVIEW_BODY_MAX) errors.body = `Keep the review under ${REVIEW_BODY_MAX} characters`;

  return errors;
}

/**
 * Add a "trust" review (written by staff) or edit any review. Mount only while open, with a `key`:
 * the form starts from props. Images are uploaded as soon as they are chosen, so anything uploaded
 * in this session and not saved is deleted again when the form is cancelled.
 */
export default function ReviewFormModal({ review, onClose }) {
  const isEdit = Boolean(review);
  const formId = useId();
  const uploadedRef = useRef(new Set()); // files uploaded during this session that are not saved yet
  const nameRef = useRef(null);

  const [form, setForm] = useState(() => ({
    product: review?.product ?? null,
    reviewerName: review?.reviewerName ?? '',
    avatar: review?.avatar ?? '',
    rating: review?.rating ?? 0,
    title: review?.title ?? '',
    body: review?.body ?? '',
    photos: review?.photos?.map((photo) => photo.file) ?? [],
    isVerifiedPurchase: review?.isVerifiedPurchase ?? true,
    isApproved: review?.isApproved ?? true,
  }));

  const discardNew = useCallback(() => {
    for (const file of uploadedRef.current) deleteUploadedImage(file).catch(() => {});
    uploadedRef.current.clear();
  }, []);

  const { errors, setErrors, clearError, saving, submit, close } = useRecordForm({
    queryKey: REVIEWS_KEY,
    noun: 'review',
    isEdit,
    onClose,
    save: (payload) => (isEdit ? updateReview(review.id, payload) : createReview(payload)),
    onSaved: () => uploadedRef.current.clear(),
    beforeClose: discardNew,
  });

  useEffect(() => {
    if (isEdit) nameRef.current?.focus();
  }, [isEdit]);

  const set = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    clearError(key === 'product' ? 'productId' : key);
  };

  /** Deletes a file right away if it was uploaded in this session (a saved file is only removed by the server on save). */
  const dropIfNew = (file) => {
    if (file && uploadedRef.current.delete(file)) deleteUploadedImage(file).catch(() => {});
  };

  const uploadAvatar = async (file) => {
    const result = await uploadReviewImage(file, 'avatars');
    uploadedRef.current.add(result.file);
    return result;
  };

  const onSubmit = (event) => {
    event.preventDefault();

    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) {
      document.getElementById(formId)?.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }

    submit({
      productId: form.product.id,
      reviewerName: form.reviewerName.trim(),
      avatar: form.avatar || null,
      rating: form.rating,
      title: form.title.trim() || null,
      body: form.body.trim(),
      photos: form.photos,
      isVerifiedPurchase: form.isVerifiedPurchase,
      isApproved: form.isApproved,
    });
  };

  return (
    <Modal
      open
      size="lg"
      onClose={close}
      title={isEdit ? 'Edit review' : 'Add review'}
      description={isEdit ? `By ${review.reviewerName}` : 'Write a review on behalf of a customer. It shows on the product page once published.'}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={close} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form={formId} size="sm" loading={saving}>
            {isEdit ? 'Save changes' : 'Add review'}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={onSubmit} noValidate className="space-y-5">
        <Field label="Product" required name="productId" htmlFor={`${formId}-product`} error={errors.productId}>
          <ProductSelect id={`${formId}-product`} value={form.product} error={errors.productId} onChange={(product) => set('product', product)} />
        </Field>

        <div className="grid gap-5 sm:grid-cols-[1fr_auto]">
          <div className="space-y-4">
            <Field label="Reviewer name" required name="reviewerName" htmlFor={`${formId}-name`} error={errors.reviewerName}>
              <TextInput
                ref={nameRef}
                id={`${formId}-name`}
                value={form.reviewerName}
                maxLength={REVIEW_NAME_MAX}
                error={errors.reviewerName}
                placeholder="e.g. Rima Akter"
                onChange={(event) => set('reviewerName', event.target.value)}
              />
            </Field>

            <Field label="Rating" required name="rating" htmlFor={`${formId}-rating`} error={errors.rating}>
              <StarInput id={`${formId}-rating`} value={form.rating} error={errors.rating} onChange={(value) => set('rating', value)} />
            </Field>
          </div>

          <Field label="Reviewer picture" name="avatar" hint="Optional">
            <ImageUpload
              tile="square"
              maxMB={8}
              value={form.avatar}
              uploader={uploadAvatar}
              onChange={(file) => {
                if (form.avatar && form.avatar !== file) dropIfNew(form.avatar);
                set('avatar', file);
              }}
            />
          </Field>
        </div>

        <Field label="Headline" name="title" htmlFor={`${formId}-title`} error={errors.title} hint="Optional. A short summary, e.g. “Worth every taka”.">
          <TextInput id={`${formId}-title`} value={form.title} maxLength={REVIEW_TITLE_MAX} error={errors.title} onChange={(event) => set('title', event.target.value)} />
        </Field>

        <Field label="Review" required name="body" htmlFor={`${formId}-body`} error={errors.body}>
          <TextArea
            id={`${formId}-body`}
            rows={5}
            value={form.body}
            maxLength={REVIEW_BODY_MAX}
            showCount
            error={errors.body}
            placeholder="What did the customer think of the product?"
            onChange={(event) => set('body', event.target.value)}
          />
        </Field>

        <Field label="Photos" name="photos" error={errors.photos}>
          <PhotoUploader
            value={form.photos}
            onChange={(photos) => set('photos', photos)}
            onUploaded={(file) => uploadedRef.current.add(file)}
            onRemoved={dropIfNew}
          />
        </Field>

        <div className="space-y-4 rounded-md border border-slate-200 p-3">
          <ToggleRow
            label="Published"
            description="Published reviews appear on the product page and count towards its rating."
            checked={form.isApproved}
            onChange={(value) => set('isApproved', value)}
          />
          <div className="border-t border-slate-100" />
          <ToggleRow
            label="Verified purchase"
            description="Shows a “Verified” badge next to the reviewer’s name."
            checked={form.isVerifiedPurchase}
            onChange={(value) => set('isVerifiedPurchase', value)}
          />
        </div>
      </form>
    </Modal>
  );
}
