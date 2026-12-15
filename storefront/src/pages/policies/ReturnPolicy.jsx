import PolicyContactList from '@/components/policy/PolicyContactList';
import PolicyLayout from '@/components/policy/PolicyLayout';
import useSettings from '@/hooks/useSettings';

export default function ReturnPolicy() {
  const { settings } = useSettings();
  const { store, policy } = settings;
  const returnsOpen = policy.returnDays > 0;

  const sections = [
    {
      title: 'Returns',
      body: returnsOpen ? (
        <p>
          You have <strong>{policy.returnDays} calendar days</strong> to return an item from the date you received it. To be eligible for a
          return, your item must be unused and in the same condition that you received it. Your item must be in the original packaging.
        </p>
      ) : (
        <p>
          We do not accept returns at the moment. If your order arrives damaged or is not what you ordered, please contact us as soon as
          possible and we will help.
        </p>
      ),
    },
    ...(returnsOpen
      ? [
          {
            title: 'Refunds',
            body: (
              <>
                <p>
                  Once we receive your item, we will inspect it and notify you that we have received your returned item. We will then tell you
                  the status of your refund.
                </p>
                <p>
                  If your return is approved, we will refund the original method of payment
                  {policy.refundDays > 0 ? `, usually within ${policy.refundDays} ${policy.refundDays === 1 ? 'day' : 'days'} of approval` : ''}.
                  The exact timing can depend on your payment provider.
                </p>
              </>
            ),
          },
          {
            title: 'Shipping for returns',
            body:
              policy.returnShipping === 'store' ? (
                <p>We cover the cost of return shipping for approved returns.</p>
              ) : (
                <p>
                  You are responsible for paying for your own shipping costs for returning your item. Shipping costs are non-refundable. If you
                  receive a refund, the cost of return shipping will be deducted from your refund.
                </p>
              ),
          },
        ]
      : []),
    {
      title: 'Contact us',
      body: (
        <>
          <p>If you have any questions about returns, contact us:</p>
          <PolicyContactList showAddress={false} />
        </>
      ),
    },
  ];

  return (
    <PolicyLayout
      title="Return policy"
      intro={`Thank you for shopping at ${store.name}. If you are not entirely satisfied with your purchase, we're here to help.`}
    >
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