import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { requestDeletion } from '@/api/account';
import Field from '@/components/ui/Field';
import FormAlert from '@/components/ui/FormAlert';
import LoadingButton from '@/components/ui/LoadingButton';
import Modal from '@/components/ui/Modal';
import TextInput from '@/components/ui/TextInput';
import useAuth from '@/hooks/useAuth';
import useToast from '@/hooks/useToast';
import { formatDate } from '@/lib/format';
import { parseApiError } from '@/lib/errors';

const CONFIRM_WORD = 'DELETE';

/** Asks the store to delete the account. An administrator carries it out, as in the Laravel dashboard. */
export default function DeleteAccountCard() {
  const { user, patchUser } = useAuth();
  const toast = useToast();

  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState('');

  const request = useMutation({
    mutationFn: requestDeletion,
    onSuccess: (message) => {
      patchUser({ deletionRequestedAt: new Date().toISOString() });
      setOpen(false);
      toast.success(message);
    },
    onError: (caught) => {
      const parsed = parseApiError(caught, 'Could not send your request.');
      setError(parsed.fieldErrors.confirmText ?? parsed.message);
    },
  });

  const close = () => {
    setOpen(false);
    setText('');
    setError('');
  };

  const submit = (event) => {
    event.preventDefault();

    if (text !== CONFIRM_WORD) {
      setError(`Type ${CONFIRM_WORD} exactly to confirm.`);
      return;
    }

    setError('');
    request.mutate(text);
  };

  return (
    <section className="sf-panel p-5 sm:p-6" aria-labelledby="delete-title">
      <h2 id="delete-title" className="text-lg">
        Delete my account
      </h2>

      {user.deletionRequestedAt ? (
        <FormAlert variant="info" className="mt-3">
          You asked us to delete your account on {formatDate(user.deletionRequestedAt)}. We are processing the request and will confirm when it is done.
        </FormAlert>
      ) : (
        <>
          <p className="mt-1 text-sm text-ink-soft">
            Ask us to delete your account and the personal details saved with it. Orders may be kept where the law requires us to keep records.
          </p>
          <LoadingButton variant="ghost" size="sm" className="mt-4" onClick={() => setOpen(true)}>
            <Trash2 className="size-4" aria-hidden="true" />
            Request account deletion
          </LoadingButton>
        </>
      )}

      {open && (
        <Modal
          title="Delete your account?"
          description="An administrator will process this within 48 hours."
          onClose={close}
          dismissible={!request.isPending}
          footer={
            <>
              <LoadingButton variant="ghost" size="sm" onClick={close} disabled={request.isPending}>
                Keep my account
              </LoadingButton>
              <LoadingButton variant="danger" size="sm" type="submit" form="delete-form" loading={request.isPending}>
                Request deletion
              </LoadingButton>
            </>
          }
        >
          <form id="delete-form" onSubmit={submit} noValidate className="space-y-3">
            <p className="text-sm text-ink-soft">
              To confirm, type <strong className="font-mono text-ink">{CONFIRM_WORD}</strong> below.
            </p>
            <Field label="Confirmation" htmlFor="delete-confirm" error={error}>
              <TextInput
                id="delete-confirm"
                name="confirmText"
                autoComplete="off"
                autoFocus
                value={text}
                error={error}
                onChange={(event) => {
                  setText(event.target.value);
                  setError('');
                }}
              />
            </Field>
          </form>
        </Modal>
      )}
    </section>
  );
}
