import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { STAFF_KEY, discardAvatarUploads, inviteStaff, uploadAvatar } from '@/api/staff';
import ImageUpload from '@/components/settings/ImageUpload';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import { Field, SelectInput, TextInput, ToggleRow } from '@/components/ui/fields';
import { MAX_AVATAR_MB, validateStaffIdentity } from '@/config/staff';
import { useToast } from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';

function validate(form) {
  const errors = validateStaffIdentity(form);
  if (!form.roleId && !form.isAdmin) errors.roleId = 'Select a role or grant super admin access';
  return errors;
}

/** Invite a new staff member, or grant access to an existing account with the same email. */
export default function InviteStaffModal({ roles, onClose, onInvited }) {
  const formId = useId();
  const nameRef = useRef(null);
  const uploadedRef = useRef(new Set());
  const toast = useToast();
  const queryClient = useQueryClient();

  const [form, setForm] = useState({ name: '', email: '', roleId: '', isAdmin: false, avatar: '' });
  const [errors, setErrors] = useState({});

  const mutation = useMutation({
    mutationFn: inviteStaff,
    onSuccess: (result) => {
      discardAvatarUploads(uploadedRef.current, [result.staff?.avatar]);
      queryClient.invalidateQueries({ queryKey: STAFF_KEY });
      toast.success(result.message);
      onInvited(result);
    },
    onError: (error) => {
      const { message, fieldErrors } = parseApiError(error, 'Could not invite the staff member.');
      setErrors(fieldErrors);
      if (Object.keys(fieldErrors).length === 0) toast.error(message);
    },
  });

  useEffect(() => {
    nameRef.current?.focus();
  }, []);

  const close = useCallback(() => {
    if (mutation.isPending) return;
    discardAvatarUploads(uploadedRef.current);
    onClose();
  }, [mutation.isPending, onClose]);

  const set = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => (current[key] ? { ...current, [key]: undefined } : current));
  };

  const upload = useCallback(async (file) => {
    const result = await uploadAvatar(file);
    uploadedRef.current.add(result.file);
    return result;
  }, []);

  const onSubmit = (event) => {
    event.preventDefault();

    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) {
      document.getElementById(formId)?.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }

    mutation.mutate({
      name: form.name.trim(),
      email: form.email.trim().toLowerCase(),
      roleId: form.roleId || null,
      isAdmin: form.isAdmin,
      avatar: form.avatar || null,
    });
  };

  const roleOptions = [{ value: '', label: 'No role' }, ...roles.map((role) => ({ value: role.id, label: role.name }))];

  return (
    <Modal
      open
      onClose={close}
      title="Invite staff member"
      description="They get a one-time link to choose their own password."
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={close} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" form={formId} size="sm" loading={mutation.isPending}>
            Send invite
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={onSubmit} noValidate className="space-y-4">
        <p className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
          If the email already belongs to an account (for example a customer), that account is given the selected access. No duplicate is
          created.
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" required name="name" htmlFor={`${formId}-name`} error={errors.name}>
            <TextInput
              ref={nameRef}
              id={`${formId}-name`}
              value={form.name}
              maxLength={255}
              autoComplete="off"
              error={errors.name}
              onChange={(event) => set('name', event.target.value)}
            />
          </Field>

          <Field label="Email" required name="email" htmlFor={`${formId}-email`} error={errors.email}>
            <TextInput
              id={`${formId}-email`}
              type="email"
              value={form.email}
              maxLength={255}
              autoComplete="off"
              error={errors.email}
              onChange={(event) => set('email', event.target.value)}
            />
          </Field>
        </div>

        <Field label="Role" name="roleId" htmlFor={`${formId}-role`} error={errors.roleId} hint="Decides which pages and actions they can use.">
          <SelectInput
            id={`${formId}-role`}
            options={roleOptions}
            value={form.roleId}
            error={errors.roleId}
            onChange={(event) => set('roleId', event.target.value)}
          />
        </Field>

        <div className="rounded-md border border-slate-200 p-3">
          <ToggleRow
            label="Super admin"
            description="Full access to everything, including staff management. Grant with care."
            checked={form.isAdmin}
            onChange={(value) => {
              set('isAdmin', value);
              setErrors((current) => ({ ...current, roleId: undefined }));
            }}
          />
        </div>

        <Field label="Profile image" name="avatar" error={errors.avatar}>
          <ImageUpload tile="square" value={form.avatar} uploader={upload} maxMB={MAX_AVATAR_MB} onChange={(file) => set('avatar', file || '')} />
        </Field>
      </form>
    </Modal>
  );
}