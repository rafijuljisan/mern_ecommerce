import { useState } from 'react';
import Field from '@/components/ui/Field';
import LoadingButton from '@/components/ui/LoadingButton';
import Modal from '@/components/ui/Modal';
import PasswordInput from '@/components/ui/PasswordInput';
import TextInput from '@/components/ui/TextInput';

/** Asks for the password (or, on an account without one, a fresh authenticator code) before a sensitive change. */
export default function ReauthDialog({ title, description, confirmLabel, danger = false, hasPassword, loading, errors = {}, onSubmit, onClose }) {
  const [value, setValue] = useState('');
  const [localError, setLocalError] = useState('');

  const field = hasPassword ? 'password' : 'code';
  const error = localError || errors[field];

  const submit = (event) => {
    event.preventDefault();

    if (!value.trim()) {
      setLocalError(hasPassword ? 'Enter your password' : 'Enter the 6-digit code');
      return;
    }

    setLocalError('');
    onSubmit({ [field]: value.trim() });
  };

  return (
    <Modal
      title={title}
      description={description}
      onClose={onClose}
      dismissible={!loading}
      footer={
        <>
          <LoadingButton variant="ghost" size="sm" onClick={onClose} disabled={loading}>
            Cancel
          </LoadingButton>
          <LoadingButton variant={danger ? 'danger' : 'primary'} size="sm" type="submit" form="reauth-form" loading={loading}>
            {confirmLabel}
          </LoadingButton>
        </>
      }
    >
      <form id="reauth-form" onSubmit={submit} noValidate>
        <Field label={hasPassword ? 'Your password' : 'Authentication code'} htmlFor="reauth-value" required error={error}>
          {hasPassword ? (
            <PasswordInput
              id="reauth-value"
              name="password"
              autoFocus
              value={value}
              error={error}
              onChange={(event) => {
                setValue(event.target.value);
                setLocalError('');
              }}
            />
          ) : (
            <TextInput
              id="reauth-value"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              maxLength={7}
              placeholder="123456"
              value={value}
              error={error}
              onChange={(event) => {
                setValue(event.target.value);
                setLocalError('');
              }}
            />
          )}
        </Field>
      </form>
    </Modal>
  );
}
