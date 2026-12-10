import { useEffect, useId, useRef, useState } from 'react';
import { ROLES_KEY, createRole, updateRole } from '@/api/roles';
import PermissionMatrix from '@/components/roles/PermissionMatrix';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import { Field, TextInput } from '@/components/ui/fields';
import { useRecordForm } from '@/hooks/useRecordForm';

function validate(form, isSystem) {
  const errors = {};
  const name = form.name.trim();

  if (!isSystem) {
    if (name.length < 2) errors.name = 'The role name must be at least 2 characters';
    else if (name.length > 100) errors.name = 'The role name is too long';
  }
  if (form.description.trim().length > 255) errors.description = 'The description is too long';

  return errors;
}

/** Create / edit modal with the permission matrix. Mount it only while open (use a `key`). */
export default function RoleFormModal({ role, catalog, onClose }) {
  const isEdit = Boolean(role);
  const isSystem = Boolean(role?.isSystem);
  const formId = useId();
  const nameRef = useRef(null);

  const [form, setForm] = useState(() => ({
    name: role?.name ?? '',
    description: role?.description ?? '',
    permissions: role?.permissions ?? [],
  }));

  const { errors, setErrors, clearError, saving, submit, close } = useRecordForm({
    queryKey: ROLES_KEY,
    noun: 'role',
    isEdit,
    onClose,
    save: (payload) => (isEdit ? updateRole(role.id, payload) : createRole(payload)),
  });

  useEffect(() => {
    if (!isSystem) nameRef.current?.focus();
  }, [isSystem]);

  const set = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    clearError(key);
  };

  const onSubmit = (event) => {
    event.preventDefault();

    const found = validate(form, isSystem);
    setErrors(found);
    if (Object.keys(found).length) {
      document.getElementById(formId)?.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }

    submit({
      ...(isSystem ? {} : { name: form.name.trim() }),
      description: form.description.trim() || null,
      permissions: form.permissions,
    });
  };

  return (
    <Modal
      open
      size="lg"
      onClose={close}
      title={isEdit ? 'Edit role' : 'New role'}
      description={isEdit ? role.name : 'Choose what people with this role can see and do.'}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={close} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form={formId} size="sm" loading={saving}>
            {isEdit ? 'Save changes' : 'Create role'}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={onSubmit} noValidate className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Role name"
            required={!isSystem}
            name="name"
            htmlFor={`${formId}-name`}
            error={errors.name}
            hint={isSystem ? 'System role names cannot be changed.' : 'e.g. editor, moderator'}
          >
            <TextInput
              ref={nameRef}
              id={`${formId}-name`}
              value={form.name}
              maxLength={100}
              disabled={isSystem}
              error={errors.name}
              onChange={(event) => set('name', event.target.value)}
            />
          </Field>

          <Field label="Description" name="description" htmlFor={`${formId}-description`} error={errors.description}>
            <TextInput
              id={`${formId}-description`}
              value={form.description}
              maxLength={255}
              error={errors.description}
              onChange={(event) => set('description', event.target.value)}
            />
          </Field>
        </div>

        <Field label="Permissions" name="permissions" error={errors.permissions}>
          <PermissionMatrix catalog={catalog} value={form.permissions} disabled={saving} onChange={(next) => set('permissions', next)} />
        </Field>
      </form>
    </Modal>
  );
}