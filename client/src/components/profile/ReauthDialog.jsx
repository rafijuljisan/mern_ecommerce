import { useId, useState } from 'react';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import PasswordField from '@/components/ui/PasswordField';
import TextField from '@/components/ui/TextField';

/** Asks for the password (or an authenticator code, for accounts without one) before a sensitive 2FA action. */
export default function ReauthDialog({ title, description, confirmLabel, danger = false, hasPassword, loading, errors = {}, onSubmit, onClose }) {
  const formId = useId();
  const [value, setValue] = useState('');
  const [localError, setLocalError] = useState('');

  const field = hasPassword ? 'password' : 'code';
  const error = localError || errors[field];

  const submit = (event) => {
    event.preventDefault();
    if (!value.trim()) {
      setLocalError(hasPassword ? 'Enter your password' : 'Enter the code from your authenticator app');
      return;
    }
    setLocalError('');
    onSubmit({ [field]: value });
  };

  return (
    <Modal
      open
      size="sm"
      onClose={loading ? () => {} : onClose}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button type="submit" form={formId} size="sm" variant={danger ? 'danger' : 'primary'} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate>
        {hasPassword ? (
          <PasswordField
            label="Your password"
            name="password"
            autoComplete="current-password"
            autoFocus
            value={value}
            onChange={(event) => setValue(event.target.value)}
            error={error}
          />
        ) : (
          <TextField
            label="Authenticator code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            maxLength={7}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            error={error}
          />
        )}
      </form>
    </Modal>
  );
}