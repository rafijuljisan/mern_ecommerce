import { paymentLabel } from '@/lib/checkout';

export default function PaymentMethods({ ctl }) {
  const { prefix, form, setField, errors, config } = ctl;
  const methods = config.paymentMethods ?? [];

  return (
    <fieldset id={`${prefix}-paymentMethod`} tabIndex={-1} className="outline-none">
      <legend className="co-label">Payment method</legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {methods.map((method) => (
          <label key={method} className="co-pay">
            <input
              type="radio"
              className="sr-only"
              name={`${prefix}-payment`}
              value={method}
              checked={form.paymentMethod === method}
              onChange={() => setField('paymentMethod', method)}
            />
            <span>{paymentLabel(method)}</span>
          </label>
        ))}
      </div>
      {errors.paymentMethod && (
        <p className="co-error" role="alert">
          {errors.paymentMethod}
        </p>
      )}
    </fieldset>
  );
}
