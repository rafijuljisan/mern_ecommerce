import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import AuthShell from '@/components/auth/AuthShell';
import TwoFactorChallengeForm from '@/components/auth/TwoFactorChallengeForm';
import FormAlert from '@/components/ui/FormAlert';
import PageSpinner from '@/components/ui/PageSpinner';
import useAuth from '@/hooks/useAuth';
import usePageTitle from '@/hooks/usePageTitle';
import { safeNext } from '@/lib/validators';

// The server only ever puts one of these codes in the URL; the wording lives here.
const REASONS = {
  denied: 'Sign-in was cancelled. You can try again, or use your email and password.',
  expired: 'That sign-in took too long or started in another browser. Please try again.',
  no_email: 'We could not get a verified email address from that account, so we cannot sign you in with it.',
  staff: 'That email belongs to a staff account. Please sign in with your email and password.',
  locked: 'This account is temporarily locked. Please try again later.',
  unavailable: 'That sign-in option is not available right now.',
  failed: 'We could not sign you in with that account. Please try again.',
};

/** The challenge token travels in the URL fragment so it never reaches a server log or a Referer header. */
function readChallengeToken() {
  return new URLSearchParams(window.location.hash.replace(/^#/, '')).get('ct');
}

/** Where Google / Facebook sign-in lands: /auth/callback?status=ok|two-factor|error */
export default function SocialCallbackPage() {
  usePageTitle('Signing you in');
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { restore, isAuthenticated } = useAuth();

  const status = params.get('status');
  const next = safeNext(params.get('next'));
  const reason = params.get('reason');

  const [challengeToken] = useState(() => (status === 'two-factor' ? readChallengeToken() : null));
  const [failed, setFailed] = useState(false);

  // Take the token out of the address bar and the browser history.
  useEffect(() => {
    if (window.location.hash) window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}`);
  }, []);

  // Signed in on the server: pick the session up from the refresh cookie.
  useEffect(() => {
    if (status !== 'ok') return undefined;

    let active = true;
    restore()
      .then(() => active && navigate(next, { replace: true }))
      .catch(() => active && setFailed(true));

    return () => {
      active = false;
    };
  }, [status, next, restore, navigate]);

  // Two-factor finished.
  useEffect(() => {
    if (status === 'two-factor' && isAuthenticated) navigate(next, { replace: true });
  }, [status, isAuthenticated, next, navigate]);

  const backToLogin = (
    <Link to="/login" className="ac-link">
      Back to sign in
    </Link>
  );

  if (status === 'ok' && !failed) return <PageSpinner label="Signing you in" />;

  if (status === 'two-factor' && challengeToken) {
    return (
      <AuthShell title="Two-step verification" subtitle="One more step to keep your account safe.">
        <TwoFactorChallengeForm
          challengeToken={challengeToken}
          onBack={() => navigate('/login', { replace: true })}
          onExpired={(message) => navigate('/login', { replace: true, state: { error: message } })}
        />
      </AuthShell>
    );
  }

  if (status === 'error' || failed || status === 'two-factor') {
    return (
      <AuthShell title="We could not sign you in" footer={backToLogin}>
        <FormAlert>{failed ? REASONS.failed : (REASONS[reason] ?? REASONS.failed)}</FormAlert>
      </AuthShell>
    );
  }

  return <Navigate to="/login" replace />;
}
