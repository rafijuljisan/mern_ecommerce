import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { RefreshCw, ShieldCheck, ShieldOff } from 'lucide-react';
import {
  TWO_FACTOR_KEY,
  beginTwoFactor,
  confirmTwoFactor,
  disableTwoFactor,
  regenerateRecoveryCodes,
} from '@/api/account';
import ReauthDialog from '@/components/profile/ReauthDialog';
import RecoveryCodesDialog from '@/components/profile/RecoveryCodesDialog';
import Button from '@/components/ui/Button';
import Panel from '@/components/ui/Panel';
import Tag from '@/components/ui/Tag';
import TextField from '@/components/ui/TextField';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';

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
    onError: (error) => toast.error(parseApiError(error, 'Could not start the setup.').message),
  });

  const confirm = useMutation({
    mutationFn: confirmTwoFactor,
    onSuccess: (result) => {
      setSetup(null);
      setRecoveryCodes(result.recoveryCodes);
      patchUser({ twoFactorEnabled: true });
      refresh();
    },
    onError: (error) => {
      const parsed = parseApiError(error, 'Could not confirm the code.');
      setCodeError(parsed.fieldErrors.code ?? parsed.message);
    },
  });

  const reauthError = (error) => {
    const parsed = parseApiError(error, 'That did not work.');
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
    onError: reauthError,
  });

  const regenerate = useMutation({
    mutationFn: regenerateRecoveryCodes,
    onSuccess: (result) => {
      setReauth(null);
      setRecoveryCodes(result.recoveryCodes);
      refresh();
    },
    onError: reauthError,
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
    <Panel
      title="Two-factor authentication"
      description="Ask for a code from an authenticator app each time you sign in."
      action={status?.enabled ? <Tag color="green">On</Tag> : <Tag>Off</Tag>}
    >
      {!status ? (
        <div className="h-16 animate-pulse rounded-md bg-slate-100" />
      ) : setup ? (
        <div className="space-y-4">
          <p className="text-sm text-slate-700">
            Scan this QR code with Google Authenticator, Authy or 1Password, then enter the 6-digit code to confirm.
          </p>

          <div className="flex flex-wrap items-start gap-5">
            <img src={setup.qrCode} alt="QR code for your authenticator app" className="size-44 rounded-md border border-slate-200 p-1" />

            <div className="min-w-0 flex-1 space-y-3">
              <div>
                <p className="text-xs font-semibold text-slate-500">Can't scan? Enter this key manually</p>
                <p className="mt-1 select-all break-all rounded-md bg-slate-50 px-2 py-1.5 font-mono text-sm text-slate-900">{setup.secret}</p>
              </div>

              <form onSubmit={submitCode} noValidate className="space-y-3">
                <TextField
                  label="Authentication code"
                  name="code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                  maxLength={7}
                  placeholder="123456"
                  value={code}
                  onChange={(event) => {
                    setCode(event.target.value);
                    setCodeError('');
                  }}
                  error={codeError}
                />
                <div className="flex gap-2">
                  <Button type="submit" size="sm" loading={confirm.isPending}>
                    Confirm and turn on
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setSetup(null)} disabled={confirm.isPending}>
                    Cancel
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </div>
      ) : status.enabled ? (
        <div className="space-y-4">
          <p className="flex items-center gap-2 text-sm font-medium text-green-800">
            <ShieldCheck className="size-4" aria-hidden="true" />
            Two-factor authentication is on.
          </p>
          <p className="text-sm text-slate-600">
            {status.recoveryCodesRemaining} recovery code{status.recoveryCodesRemaining === 1 ? '' : 's'} left.
            {status.recoveryCodesRemaining <= 2 && ' Generate new ones before you run out.'}
          </p>

          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => setReauth('regenerate')}>
              <RefreshCw className="size-4" aria-hidden="true" />
              New recovery codes
            </Button>
            <Button variant="danger" size="sm" onClick={() => setReauth('disable')}>
              <ShieldOff className="size-4" aria-hidden="true" />
              Turn off
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-slate-600">
            {status.pending
              ? 'Setup was started but not finished. Start again to get a fresh QR code.'
              : 'Protect your account even if your password leaks. You will need an authenticator app on your phone.'}
          </p>
          <Button size="sm" loading={begin.isPending} onClick={() => begin.mutate()}>
            <ShieldCheck className="size-4" aria-hidden="true" />
            {status.pending ? 'Start again' : 'Set up two-factor authentication'}
          </Button>
        </div>
      )}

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
    </Panel>
  );
}