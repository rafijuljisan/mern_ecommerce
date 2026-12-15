import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { RefreshCw, ShieldCheck, ShieldOff } from 'lucide-react';
import { TWO_FACTOR_KEY, beginTwoFactor, confirmTwoFactor, disableTwoFactor, regenerateRecoveryCodes } from '@/api/account';
import ReauthDialog from '@/components/account/ReauthDialog';
import RecoveryCodesDialog from '@/components/account/RecoveryCodesDialog';
import Field from '@/components/ui/Field';
import LoadingButton from '@/components/ui/LoadingButton';
import TextInput from '@/components/ui/TextInput';
import useAuth from '@/hooks/useAuth';
import useToast from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';

/** Turn two-factor authentication on or off and manage the recovery codes. `status` is GET /account/two-factor. */
export default function TwoFactorCard({ status }) {
  const { patchUser } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [setup, setSetup] = useState(null); // { secret, qrCode }
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState(null);
  const [reauth, setReauth] = useState(null); // 'disable' | 'regenerate'
  const [reauthErrors, setReauthErrors] = useState({});

  const refresh = () => queryClient.invalidateQueries({ queryKey: TWO_FACTOR_KEY });

  const begin = useMutation({
    mutationFn: beginTwoFactor,
    onSuccess: (result) => {
      setSetup(result);
      setCode('');
      setCodeError('');
    },
    onError: (caught) => toast.error(parseApiError(caught, 'Could not start the setup.').message),
  });

  const confirm = useMutation({
    mutationFn: confirmTwoFactor,
    onSuccess: (result) => {
      setSetup(null);
      setRecoveryCodes(result.recoveryCodes);
      patchUser({ twoFactorEnabled: true });
      refresh();
    },
    onError: (caught) => {
      const parsed = parseApiError(caught, 'Could not confirm the code.');
      setCodeError(parsed.fieldErrors.code ?? parsed.message);
    },
  });

  const reauthFailed = (caught) => {
    const parsed = parseApiError(caught, 'That did not work.');
    setReauthErrors(Object.keys(parsed.fieldErrors).length ? parsed.fieldErrors : { password: parsed.message, code: parsed.message });
  };

  const disable = useMutation({
    mutationFn: disableTwoFactor,
    onSuccess: () => {
      setReauth(null);
      patchUser({ twoFactorEnabled: false });
      refresh();
      toast.success('Two-factor authentication is off.');
    },
    onError: reauthFailed,
  });

  const regenerate = useMutation({
    mutationFn: regenerateRecoveryCodes,
    onSuccess: (result) => {
      setReauth(null);
      setRecoveryCodes(result.recoveryCodes);
      refresh();
    },
    onError: reauthFailed,
  });

  const closeReauth = () => {
    setReauth(null);
    setReauthErrors({});
  };

  const submitCode = (event) => {
    event.preventDefault();
    if (!code.trim()) {
      setCodeError('Enter the 6-digit code');
      return;
    }
    setCodeError('');
    confirm.mutate(code.trim());
  };

  return (
    <section className="sf-panel p-5 sm:p-6" aria-labelledby="two-factor-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="two-factor-title" className="text-lg">
            Two-factor authentication
          </h2>
          <p className="mt-1 text-sm text-ink-soft">Ask for a code from an authenticator app each time you sign in.</p>
        </div>
        {status && (
          <span
            className={`shrink-0 rounded-pill px-2.5 py-1 text-[11px] font-bold ${status.enabled ? 'bg-success/15 text-success' : 'bg-sunken text-ink-faint'}`}
          >
            {status.enabled ? 'On' : 'Off'}
          </span>
        )}
      </div>

      <div className="mt-5">
        {!status ? (
          <div className="h-16 animate-pulse rounded-control bg-sunken" />
        ) : setup ? (
          <div className="space-y-4">
            <p className="text-sm text-ink-soft">Scan this QR code with Google Authenticator, Authy or 1Password, then enter the 6-digit code to confirm.</p>

            <div className="flex flex-wrap items-start gap-5">
              {/* White behind the code on purpose: QR codes need a light background in every theme. */}
              <img src={setup.qrCode} alt="QR code for your authenticator app" className="size-44 rounded-control border border-line bg-white p-1" />

              <div className="min-w-0 flex-1 basis-56 space-y-4">
                <div>
                  <p className="text-xs font-semibold text-ink-faint">Cannot scan? Enter this key by hand</p>
                  <p className="mt-1 select-all break-all rounded-control bg-sunken px-2.5 py-2 font-mono text-sm text-ink">{setup.secret}</p>
                </div>

                <form onSubmit={submitCode} noValidate className="space-y-3">
                  <Field label="Authentication code" htmlFor="two-factor-setup-code" error={codeError}>
                    <TextInput
                      id="two-factor-setup-code"
                      name="code"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      autoFocus
                      maxLength={7}
                      placeholder="123456"
                      value={code}
                      error={codeError}
                      onChange={(event) => {
                        setCode(event.target.value);
                        setCodeError('');
                      }}
                    />
                  </Field>

                  <div className="flex gap-2">
                    <LoadingButton type="submit" size="sm" loading={confirm.isPending}>
                      Confirm and turn on
                    </LoadingButton>
                    <LoadingButton variant="ghost" size="sm" onClick={() => setSetup(null)} disabled={confirm.isPending}>
                      Cancel
                    </LoadingButton>
                  </div>
                </form>
              </div>
            </div>
          </div>
        ) : status.enabled ? (
          <div className="space-y-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-success">
              <ShieldCheck className="size-4" aria-hidden="true" />
              Two-factor authentication is on.
            </p>
            <p className="text-sm text-ink-soft">
              {status.recoveryCodesRemaining} recovery code{status.recoveryCodesRemaining === 1 ? '' : 's'} left.
              {status.recoveryCodesRemaining <= 2 && ' Generate new ones before you run out.'}
            </p>

            <div className="flex flex-wrap gap-2">
              <LoadingButton variant="ghost" size="sm" onClick={() => setReauth('regenerate')}>
                <RefreshCw className="size-4" aria-hidden="true" />
                New recovery codes
              </LoadingButton>
              <LoadingButton variant="ghost" size="sm" onClick={() => setReauth('disable')}>
                <ShieldOff className="size-4" aria-hidden="true" />
                Turn off
              </LoadingButton>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-ink-soft">
              {status.pending
                ? 'Setup was started but not finished. Start again to get a fresh QR code.'
                : 'Protect your account even if your password leaks. You will need an authenticator app on your phone.'}
            </p>
            <LoadingButton size="sm" loading={begin.isPending} onClick={() => begin.mutate()}>
              <ShieldCheck className="size-4" aria-hidden="true" />
              {status.pending ? 'Start again' : 'Set up two-factor authentication'}
            </LoadingButton>
          </div>
        )}
      </div>

      {reauth === 'disable' && (
        <ReauthDialog
          title="Turn off two-factor authentication?"
          description="Your account will be protected by your password only."
          confirmLabel="Turn off"
          danger
          hasPassword={status.hasPassword}
          loading={disable.isPending}
          errors={reauthErrors}
          onSubmit={(credentials) => {
            setReauthErrors({});
            disable.mutate(credentials);
          }}
          onClose={closeReauth}
        />
      )}

      {reauth === 'regenerate' && (
        <ReauthDialog
          title="Generate new recovery codes?"
          description="Your current recovery codes stop working."
          confirmLabel="Generate"
          hasPassword={status.hasPassword}
          loading={regenerate.isPending}
          errors={reauthErrors}
          onSubmit={(credentials) => {
            setReauthErrors({});
            regenerate.mutate(credentials);
          }}
          onClose={closeReauth}
        />
      )}

      {recoveryCodes && <RecoveryCodesDialog codes={recoveryCodes} onClose={() => setRecoveryCodes(null)} />}
    </section>
  );
}
