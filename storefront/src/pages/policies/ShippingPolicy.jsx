import { Link } from 'react-router-dom';
import PolicyContactList from '@/components/policy/PolicyContactList';
import PolicyLayout from '@/components/policy/PolicyLayout';
import useMoney from '@/hooks/useMoney';
import useSettings from '@/hooks/useSettings';
import { processingRange } from '@/lib/policy';

export default function ShippingPolicy() {
  const { settings } = useSettings();
  const formatMoney = useMoney();
  const { store, policy, shipping } = settings;

  const sections = [
    {
      title: 'Order processing time',
      body: (
        <>
          <p>
            All orders are processed {processingRange(policy)}. Orders are not shipped or delivered on weekends or holidays.
          </p>
          <p>
            If we are experiencing a high volume of orders, shipments may be delayed by a few days. Please allow additional days in transit
            for delivery. If there will be a significant delay in shipment of your order, we will contact you.
          </p>
        </>
      ),
    },
    {
      title: 'Shipping rates & delivery estimates',
      body: (
        <>
          <p>
            Shipping charges for your order are calculated and shown at checkout, before you place the order.
            {shipping.cost > 0 ? ` Delivery starts at ${formatMoney(shipping.cost)}, and the final charge can depend on your delivery area.` : ''}
          </p>
          {shipping.freeAbove > 0 && (
            <p>
              Orders above <strong>{formatMoney(shipping.freeAbove)}</strong> ship free.
            </p>
          )}
          <p>Delivery delays can occasionally occur.</p>
        </>
      ),
    },
    {
      title: 'Order tracking',
      body: (
        <p>
          Once your order has shipped you can follow it at any time on our <Link to="/track-order">Track order</Link> page, using your order
          number.
        </p>
      ),
    },
    {
      title: 'Damages',
      body: (
        <p>
          <strong>{store.name}</strong> is not liable for any products damaged or lost during shipping. If you received your order damaged,
          please contact the shipment carrier to file a claim. Please save all packaging materials and damaged goods before filing a claim.
        </p>
      ),
    },
    {
      title: 'Contact us',
      body: (
        <>
          <p>If you have any further questions about our shipping policy, please reach out to our support team:</p>
          <PolicyContactList showAddress={false} />
        </>
      ),
    },
  ];

  return (
    <PolicyLayout
      title="Shipping policy"
      intro={`Welcome to ${store.name}. Below are the terms and conditions that make up our Shipping Policy.`}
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