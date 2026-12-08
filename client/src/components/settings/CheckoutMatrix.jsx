import { CHECKOUT_ROWS } from '@/config/settingsSchema';
import { Switch } from '@/components/settings/controls';

export default function CheckoutMatrix({ draft, setMany, disabled }) {
  return (
    <div>
      <div className="grid grid-cols-[minmax(0,1fr)_5rem_5rem] items-center gap-2 bg-slate-50/70 px-5 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        <span>Field</span>
        <span className="text-center">Show</span>
        <span className="text-center">Require</span>
      </div>

      <div className="divide-y divide-slate-100">
        {CHECKOUT_ROWS.map((row) => {
          const visibleKey = `checkout_${row.id}_visible`;
          const requiredKey = `checkout_${row.id}_required`;
          const visible = Boolean(draft[visibleKey]);

          return (
            <div key={row.id} className="grid grid-cols-[minmax(0,1fr)_5rem_5rem] items-center gap-2 px-5 py-3.5">
              <span className="text-sm font-medium text-slate-800">{row.label}</span>

              <span className="flex justify-center">
                <Switch
                  label={`Show ${row.label}`}
                  checked={visible}
                  disabled={disabled}
                  // Hiding a field also makes it optional, so the form can never demand a hidden field.
                  onChange={(next) => setMany({ [visibleKey]: next, ...(next || row.noRequired ? {} : { [requiredKey]: false }) })}
                />
              </span>

              <span className="flex justify-center">
                {row.noRequired ? (
                  <span className="text-xs italic text-slate-400">n/a</span>
                ) : (
                  <Switch
                    label={`Require ${row.label}`}
                    checked={Boolean(draft[requiredKey])}
                    disabled={disabled || !visible}
                    onChange={(next) => setMany({ [requiredKey]: next })}
                  />
                )}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}