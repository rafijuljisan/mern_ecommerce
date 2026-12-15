import PolicyContactList from '@/components/policy/PolicyContactList';
import PolicyLayout from '@/components/policy/PolicyLayout';
import useSettings from '@/hooks/useSettings';

export default function TermsConditions() {
  const { settings } = useSettings();
  const { store } = settings;

  const sections = [
    {
      title: 'Acceptance of terms',
      body: (
        <p>
          By accessing this website, we assume you accept these terms and conditions. Do not continue to use <strong>{store.name}</strong> if
          you do not agree to all of the terms and conditions stated on this page.
        </p>
      ),
    },
    {
      title: 'License and intellectual property',
      body: (
        <p>
          Unless otherwise stated, <strong>{store.name}</strong> and/or its licensors own the intellectual property rights for all material on
          this site. All intellectual property rights are reserved. You may access this material for your own personal use, subject to the
          restrictions set in these terms and conditions.
        </p>
      ),
    },
    {
      title: 'User accounts',
      body: (
        <p>
          When you create an account with us, you must provide information that is accurate, complete and current at all times. Failure to do
          so is a breach of the terms and may result in immediate termination of your account.
        </p>
      ),
    },
    {
      title: 'Modifications to the service and prices',
      body: (
        <p>
          Prices for our products are subject to change without notice. We reserve the right at any time to modify or discontinue the service
          (or any part of it) without notice.
        </p>
      ),
    },
    {
      title: 'Contact information',
      body: (
        <>
          <p>Questions about these terms should be sent to us at:</p>
          <PolicyContactList />
        </>
      ),
    },
  ];

  return (
    <PolicyLayout title="Terms & conditions" intro={`Welcome to ${store.name}! These terms outline the rules for using our website and services.`}>
      {sections.map((section, index) => (
        <section key={section.title}>
          <h2>
            {index + 1}. {section.title}
          </h2>
          {section.body}
        </section>
      ))}
    </PolicyLayout>
  );
}