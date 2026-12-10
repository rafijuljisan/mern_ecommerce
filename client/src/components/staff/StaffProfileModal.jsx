import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { STAFF_KEY, discardAvatarUploads, updateStaffProfile, uploadAvatar } from '@/api/staff';
import ImageUpload from '@/components/settings/ImageUpload';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import { Field, TextInput } from '@/components/ui/fields';
import { MAX_AVATAR_MB, validateStaffIdentity } from '@/config/staff';
import { useRecordForm } from '@/hooks/useRecordForm';

/** Edit a staff member's name, email and photo. Mount only while open (use a `key`). */
export default function StaffProfileModal({ member, onClose }) {
  const formId = useId();
  const nameRef = useRef(null);
  const uploadedRef = useRef(new Set());
  const originalAvatar = member.avatar ?? '';

  const [form, setForm] = useState(() => ({ name: member.name, email: member.email, avatar: originalAvatar }));

  const discard = useCallback(() => discardAvatarUploads(uploadedRef.current), []);

  const { errors, setErrors, clearError, saving, submit, close } = useRecordForm({
    queryKey: STAFF_KEY,
    noun: 'profile',
    isEdit: true,
    onClose,
    beforeClose: discard,
    onSaved: (saved) => discardAvatarUploads(uploadedRef.current, [saved?.avatar]),
    save: (payload) => updateStaffProfile(member.id, payload),
  });

  useEffect(() => {
    nameRef.current?.focus();
  }, []);

  const set = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    clearError(key);
  };

  const upload = useCallback(async (file) => {
    const result = await uploadAvatar(file);
    uploadedRef.current.add(result.file);
    return result;
  }, []);

  const onSubmit = (event) => {
    event.preventDefault();

    const found = validateStaffIdentity(form);
    setErrors(found);
    if (Object.keys(found).length) {
      document.getElementById(formId)?.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }

    submit({
      name: form.name.trim(),
      email: form.email.trim().toLowerCase(),
      // Only send the photo when it changed: a migrated Laravel path is left untouched.
      avatar: form.avatar === originalAvatar ? undefined : form.avatar || null,
    });
  };

  return (
    <Modal
      open
      onClose={close}
      title="Edit profile"
      description={member.email}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={close} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form={formId} size="sm" loading={saving}>
            Save changes
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={onSubmit} noValidate className="space-y-4">
        <Field label="Name" required name="name" htmlFor={`${formId}-name`} error={errors.name}>
          <TextInput
            ref={nameRef}
            id={`${formId}-name`}
            value={form.name}
            maxLength={255}
            error={errors.name}
            onChange={(event) => set('name', event.target.value)}
          />
        </Field>

        <Field
          label="Email"
          required
          name="email"
          htmlFor={`${formId}-email`}
          error={errors.email}
          hint="They sign in with this address."
        >
          <TextInput
            id={`${formId}-email`}
            type="email"
            value={form.email}
            maxLength={255}
            error={errors.email}
            onChange={(event) => set('email', event.target.value)}
          />
        </Field>

        <Field label="Profile image" name="avatar" error={errors.avatar}>
          <ImageUpload tile="square" value={form.avatar} uploader={upload} maxMB={MAX_AVATAR_MB} onChange={(file) => set('avatar', file || '')} />
        </Field>
      </form>
    </Modal>
  );
}