import PolicyContactList from '@/components/policy/PolicyContactList';
import PolicyLayout from '@/components/policy/PolicyLayout';
import useSettings from '@/hooks/useSettings';

const listFormat = new Intl.ListFormat('en', { style: 'long', type: 'conjunction' });

/** Each section is { title, paragraphs?, items?, after? }. Text that depends on settings is built from `ctx`. */
function buildSections({ name, trackers, payments }) {
  return [
    {
      title: 'Introduction',
      paragraphs: [
        `Welcome to ${name}. We respect your privacy and are committed to protecting the personal information you provide when using our website, placing an order, or contacting us.`,
        'By using our website or purchasing our products, you agree to the practices described in this Privacy Policy.',
      ],
    },
    {
      title: 'Information we collect',
      paragraphs: ['When you place an order or interact with our website, we may collect information necessary to provide our services, including:'],
      items: [
        'Your name',
        'Phone number',
        'Email address, when provided',
        'Delivery and shipping address',
        'City, area and postal information',
        'Order details and purchase history',
        'Order notes or information you voluntarily provide',
      ],
    },
    {
      title: 'How we use your information',
      paragraphs: ['We use the information we collect only when necessary to operate our store and give you a better shopping experience:'],
      items: [
        'Process and confirm your orders',
        'Deliver products to your provided address',
        'Contact you regarding your order',
        'Provide customer support',
        'Process returns, refunds or order-related requests',
        'Improve our products, website and services',
        'Prevent fraud, abuse or unauthorized activity',
        'Send promotional communications when permitted and appropriate',
      ],
    },
    {
      title: 'Order and payment information',
      paragraphs: [
        'We may retain information related to your orders, including products purchased, order amount, delivery information and order status.',
        `Payment information is handled according to the payment method you choose${payments.length ? ` (${listFormat.format(payments)})` : ''}. We do not intentionally store sensitive payment credentials such as card PINs or passwords.`,
      ],
    },
    {
      title: 'Cookies and website technologies',
      paragraphs: [
        'Our website may use cookies and similar technologies to keep essential features working, remember preferences, understand website usage and improve your shopping experience.',
      ],
    },
    {
      title: 'Analytics and advertising',
      paragraphs: trackers.length
        ? [
            `We use ${listFormat.format(trackers)} to understand website traffic, measure advertising performance and improve our services.`,
            'These services may collect information such as browser type, device information, pages visited and interactions with our website.',
          ]
        : ['We do not currently use third-party analytics or advertising services on this website.'],
    },
    {
      title: 'Sharing your information',
      paragraphs: ['We do not sell or rent your personal information. We may share necessary information with trusted service providers when required to fulfil your order or operate our business:'],
      items: [
        'Courier and delivery partners',
        'Payment service providers',
        'Website hosting and technology providers',
        'Analytics and advertising service providers',
        'Government or legal authorities when legally required',
      ],
      after: 'We only share information that is reasonably necessary for the relevant service or legal requirement.',
    },
    {
      title: 'Delivery and courier services',
      paragraphs: [
        'To deliver your order, we may provide your name, phone number, delivery address and relevant order information to our courier or logistics partners.',
        'This information is used only for order fulfilment and delivery.',
      ],
    },
    {
      title: 'Data security',
      paragraphs: [
        'We take reasonable administrative and technical measures to protect your personal information against unauthorized access, alteration, disclosure or misuse.',
        'However, no internet-based service can guarantee absolute security, and we cannot guarantee that information sent over the internet will always remain completely secure.',
      ],
    },
    {
      title: 'Data retention',
      paragraphs: [
        'We may keep your information for as long as reasonably necessary to fulfil orders, provide customer support, maintain business records, resolve disputes, prevent fraud and comply with legal or accounting requirements.',
      ],
    },
    {
      title: 'Third-party links',
      paragraphs: [
        'Our website may contain links to third-party websites or services. We are not responsible for the privacy practices, content or security of websites operated by third parties.',
        'We recommend reviewing the privacy policy of any third-party website before providing personal information.',
      ],
    },
    {
      title: "Children's privacy",
      paragraphs: [
        'Our services are not intended to knowingly collect personal information from children without appropriate consent. If you believe a child has provided personal information to us, please contact us so that we can review and take appropriate action.',
      ],
    },
    {
      title: 'Your privacy rights',
      paragraphs: [
        'Depending on applicable law, you may have rights regarding your personal information, including requesting access, correction or deletion of certain information.',
        'To make a privacy-related request, please contact us using the details below.',
      ],
    },
    {
      title: 'Changes to this privacy policy',
      paragraphs: [
        'We may update this Privacy Policy from time to time to reflect changes in our services, technology, business practices or applicable requirements. Any updated version will be published on this page.',
      ],
    },
  ];
}

export default function PrivacyPolicy() {
  const { settings } = useSettings();
  const { store, chrome, analytics, policy } = settings;

  const trackers = [
    analytics.ga4.enabled && analytics.ga4.id && 'Google Analytics',
    analytics.facebookPixel.enabled && analytics.facebookPixel.id && 'Meta Pixel',
    analytics.tiktokPixel.enabled && analytics.tiktokPixel.id && 'TikTok Pixel',
  ].filter(Boolean);

  const sections = buildSections({ name: store.name, trackers, payments: chrome.paymentMethods });

  return (
    <PolicyLayout
      title="Privacy policy"
      intro={`Your privacy is important to us. This policy explains how ${store.name} collects, uses and protects your information.`}
    >
      {sections.map((section, index) => (
        <section key={section.title}>
          <h2>
            {index + 1}. {section.title}
          </h2>
          {section.paragraphs?.map((text) => (
            <p key={text}>{text}</p>
          ))}
          {section.items && (
            <ul>
              {section.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
          {section.after && <p>{section.after}</p>}
        </section>
      ))}

      <section>
        <h2>{sections.length + 1}. Contact us</h2>
        <p>
          If you have any questions, concerns or requests about this Privacy Policy, please contact <strong>{store.name}</strong>
          {policy.responseHours ? `. We aim to reply within ${policy.responseHours} hours.` : '.'}
        </p>
        <PolicyContactList />
      </section>
    </PolicyLayout>
  );
}