import useSettings from '@/hooks/useSettings';
import { phoneHref } from '@/lib/policy';

/** Email, phone (with hours) and address from the store profile. Anything that is empty is left out. */
export default function PolicyContactList({ showAddress = true }) {
  const { settings } = useSettings();
  const { store, chrome } = settings;
  const address = showAddress ? store.address : '';

  if (!store.email && !store.phone && !address) return null;

  return (
    <ul>
      {store.email && (
        <li>
          <strong>Email:</strong> <a href={`mailto:${store.email}`}>{store.email}</a>
        </li>
      )}
      {store.phone && (
        <li>
          <strong>Phone:</strong> <a href={phoneHref(store.phone)}>{store.phone}</a>
          {chrome.hotlineHours ? ` (${chrome.hotlineHours})` : ''}
        </li>
      )}
      {address && (
        <li>
          <strong>Address:</strong> {address}
        </li>
      )}
    </ul>
  );
}