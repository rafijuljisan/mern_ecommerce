import { getBoolSetting } from '../../services/settingsService.js';
import { PAYMENT_METHODS } from '../../config/orderStatus.js';

// Defaults match Laravel's Checkout::$field* properties. Admin settings override them:
// checkout_{field}_visible and checkout_{field}_required.
const FIELDS = {
  email: { visible: true, required: true },
  phone: { visible: true, required: true },
  address: { visible: true, required: true },
  city: { visible: true, required: true },
  postal: { visible: true, required: false },
  notes: { visible: true, required: false },
  weight: { visible: true, required: false },
  zone: { visible: true, required: true },
};

export async function getCheckoutFields() {
  const entries = await Promise.all(
    Object.entries(FIELDS).map(async ([name, def]) => [
      name,
      {
        visible: await getBoolSetting(`checkout_${name}_visible`, def.visible),
        required: await getBoolSetting(`checkout_${name}_required`, def.required),
      },
    ])
  );
  return Object.fromEntries(entries);
}

export { PAYMENT_METHODS };