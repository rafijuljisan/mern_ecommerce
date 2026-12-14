import useMoney from '@/hooks/useMoney';

function Field({ id, label, required, error, hint, className, children }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="co-label">
        {label}
        {required && <i aria-hidden="true"> *</i>}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="co-error" role="alert">
          {error}
        </p>
      )}
      {!error && hint && <p className="co-hint">{hint}</p>}
    </div>
  );
}

/** Customer details. Which fields exist, and which are required, comes from the admin checkout settings. */
export default function CheckoutFields({ ctl, compact = false }) {
  const { prefix, form, setField, errors, config } = ctl;
  const { fields, zones } = config;
  const money = useMoney();

  const id = (name) => `${prefix}-${name}`;
  const wide = compact ? '' : 'sm:col-span-2';
  const bind = (name) => ({
    id: id(name),
    name,
    className: 'co-input',
    value: form[name],
    onChange: (event) => setField(name, event.target.value),
    'aria-invalid': errors[name] ? 'true' : undefined,
    'aria-describedby': errors[name] ? `${id(name)}-error` : undefined,
  });

  return (
    <div className={compact ? 'grid gap-4' : 'grid gap-4 sm:grid-cols-2'}>
      {/* Honeypot: invisible to people, bots tend to fill it in. */}
      <div className="co-hp" aria-hidden="true">
        <label htmlFor={id('hpWebsite')}>Website</label>
        <input
          id={id('hpWebsite')}
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={form.hpWebsite}
          onChange={(event) => setField('hpWebsite', event.target.value)}
        />
      </div>

      <Field className={wide} id={id('name')} label="Full name" required error={errors.name}>
        <input {...bind('name')} type="text" autoComplete="name" placeholder="Your full name" />
      </Field>

      {fields.phone.visible && (
        <Field id={id('phone')} label="Phone number" required={fields.phone.required} error={errors.phone}>
          <input {...bind('phone')} type="tel" inputMode="tel" autoComplete="tel" placeholder="01XXXXXXXXX" />
        </Field>
      )}

      {fields.email.visible && (
        <Field id={id('email')} label="Email" required={fields.email.required} error={errors.email}>
          <input {...bind('email')} type="email" autoComplete="email" placeholder="you@example.com" />
        </Field>
      )}

      {fields.address.visible && (
        <Field className={wide} id={id('address')} label="Address" required={fields.address.required} error={errors.address}>
          <textarea {...bind('address')} rows={2} autoComplete="street-address" placeholder="House, road, area" />
        </Field>
      )}

      {fields.city.visible && (
        <Field id={id('city')} label="City" required={fields.city.required} error={errors.city}>
          <input {...bind('city')} type="text" autoComplete="address-level2" placeholder="e.g. Dhaka" />
        </Field>
      )}

      {fields.postal.visible && (
        <Field id={id('postalCode')} label="Postal code" required={fields.postal.required} error={errors.postalCode}>
          <input {...bind('postalCode')} type="text" inputMode="numeric" autoComplete="postal-code" />
        </Field>
      )}

      {fields.zone.visible && zones.length > 0 && (
        <Field className={wide} id={id('zoneId')} label="Delivery zone" required={fields.zone.required} error={errors.zoneId}>
          <select {...bind('zoneId')}>
            {!form.zoneId && <option value="">Choose a zone</option>}
            {zones.map((zone) => (
              <option key={zone.id} value={zone.id}>
                {zone.name} · {money(zone.baseCharge)}
              </option>
            ))}
          </select>
        </Field>
      )}

      {fields.weight.visible && (
        <Field id={id('weightKg')} label="Weight (kg)" required={fields.weight.required} error={errors.weightKg}>
          <input {...bind('weightKg')} type="text" inputMode="decimal" />
        </Field>
      )}

      {fields.notes.visible && (
        <Field className={wide} id={id('notes')} label="Order notes" required={fields.notes.required} error={errors.notes}>
          <textarea {...bind('notes')} rows={2} placeholder="Anything we should know about your delivery?" />
        </Field>
      )}
    </div>
  );
}
