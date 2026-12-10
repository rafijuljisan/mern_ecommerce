import { useId, useState } from 'react';
import { STAFF_KEY, updateStaffRole } from '@/api/staff';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import { Field, SelectInput } from '@/components/ui/fields';
import { useRecordForm } from '@/hooks/useRecordForm';

/** Pick the one role a staff member holds. Mount only while open (use a `key`). */
export default function StaffRoleModal({ member, roles, onClose }) {
  const formId = useId();
  const [roleId, setRoleId] = useState(member.role?.id ?? '');

  const { errors, clearError, saving, submit, close } = useRecordForm({
    queryKey: STAFF_KEY,
    noun: 'role',
    isEdit: true,
    onClose,
    save: (id) => updateStaffRole(member.id, id),
  });

  const selected = roles.find((role) => role.id === roleId);
  const losesAccess = !roleId && !member.isAdmin && member.directPermissions === 0;

  const roleOptions = [{ value: '', label: 'No role' }, ...roles.map((role) => ({ value: role.id, label: role.name }))];

  return (
    <Modal
      open
      size="sm"
      onClose={close}
      title="Change role"
      description={member.name}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={close} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form={formId} size="sm" loading={saving} variant={losesAccess ? 'danger' : 'primary'}>
            Save role
          </Button>
        </>
      }
    >
      <form
        id={formId}
        noValidate
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          submit(roleId || null);
        }}
      >
        <Field
          label="Role"
          name="roleId"
          htmlFor={`${formId}-role`}
          error={errors.roleId}
          hint={selected ? `${selected.permissions.length} permissions` : undefined}
        >
          <SelectInput
            id={`${formId}-role`}
            options={roleOptions}
            value={roleId}
            error={errors.roleId}
            onChange={(event) => {
              setRoleId(event.target.value);
              clearError('roleId');
            }}
          />
        </Field>

        {losesAccess && (
          <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            Without a role, {member.name} loses access to the admin panel and becomes a regular customer.
          </p>
        )}
      </form>
    </Modal>
  );
}