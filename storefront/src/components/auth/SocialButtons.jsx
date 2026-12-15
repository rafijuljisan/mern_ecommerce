import { useQuery } from '@tanstack/react-query';
import { PROVIDERS_KEY, fetchProviders, socialLoginUrl } from '@/api/auth';

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
      <path fill="#4285F4" d="M23.52 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.81z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.88-3a7.2 7.2 0 0 1-10.72-3.78H1.34v3.09A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.34 14.31a7.2 7.2 0 0 1 0-4.62V6.6H1.34a12 12 0 0 0 0 10.8l4-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.43-3.43A11.5 11.5 0 0 0 12 0 12 12 0 0 0 1.34 6.6l4 3.09A7.2 7.2 0 0 1 12 4.75z" />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
      <path
        fill="#1877F2"
        d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.69 4.53-4.69 1.31 0 2.69.24 2.69.24v2.97h-1.51c-1.49 0-1.96.93-1.96 1.88v2.26h3.33l-.53 3.49h-2.8V24C19.61 23.1 24 18.1 24 12.07z"
      />
    </svg>
  );
}

const BUTTONS = [
  { id: 'google', label: 'Continue with Google', Icon: GoogleIcon },
  { id: 'facebook', label: 'Continue with Facebook', Icon: FacebookIcon },
];

/** "Continue with Google / Facebook", only for the providers the store has set up. Renders nothing when there are none. */
export default function SocialButtons({ next = '/account' }) {
  const { data } = useQuery({ queryKey: PROVIDERS_KEY, queryFn: fetchProviders, staleTime: 5 * 60_000, retry: false });

  const available = BUTTONS.filter((button) => data?.[button.id]);
  if (available.length === 0) return null;

  return (
    <div className="space-y-4">
      <div className="space-y-2.5">
        {available.map(({ id, label, Icon }) => (
          // A plain link on purpose: the browser leaves for the provider and comes back to /auth/callback.
          <a key={id} href={socialLoginUrl(id, next)} className="sf-btn sf-btn--ghost sf-btn--block">
            <Icon />
            {label}
          </a>
        ))}
      </div>

      <div className="ac-divider">or</div>
    </div>
  );
}
