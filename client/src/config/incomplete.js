import { titleCase } from '@/lib/format';

/**
 * Contact outcomes. Mirrors CALL_STATUSES in server/src/config/incompleteOrder.js
 * (the server also lists them at GET /admin/incomplete-orders/call-statuses).
 * `color` is limited to the Tag colors the admin already uses.
 */
const status = (value, label, group, color) => ({ value, label, group, color });

export const CALL_STATUS_LIST = [
  status('not_called', 'Not Contacted', 'Start', 'gray'),

  status('answered', 'Call Answered', 'Calls', 'green'),
  status('no_answer', 'No Answer', 'Calls', 'amber'),
  status('busy', 'Busy', 'Calls', 'amber'),
  status('switched_off', 'Switched Off', 'Calls', 'red'),
  status('wrong_number', 'Wrong Number', 'Calls', 'red'),
  status('call_back_later', 'Call Back Later', 'Calls', 'blue'),

  status('sms_sent', 'SMS Sent', 'Messages', 'blue'),
  status('whatsapp_sent', 'WhatsApp Sent', 'Messages', 'green'),
  status('messenger_sent', 'Messenger Sent', 'Messages', 'blue'),
  status('msg_seen', 'Message Seen', 'Messages', 'blue'),
  status('msg_replied', 'Replied', 'Messages', 'green'),
  status('msg_no_reply', 'No Reply', 'Messages', 'amber'),

  status('will_order_later', 'Will Order Later', 'Result', 'blue'),
  status('not_interested', 'Not Interested', 'Result', 'red'),
  status('already_ordered', 'Already Ordered', 'Result', 'green'),
];

export const CALL_STATUS_BY_VALUE = Object.fromEntries(CALL_STATUS_LIST.map((item) => [item.value, item]));

/** [{ label: 'Calls', options: [...] }] in display order, for <optgroup>s. */
export const CALL_STATUS_GROUPS = CALL_STATUS_LIST.reduce((groups, item) => {
  const found = groups.find((group) => group.label === item.group);
  if (found) found.options.push(item);
  else groups.push({ label: item.group, options: [item] });
  return groups;
}, []);

export const CALL_STATUS_FILTER = [{ value: '', label: 'Any contact status' }, ...CALL_STATUS_LIST.map(({ value, label }) => ({ value, label }))];

const SOURCE_LABELS = {
  checkout: 'Checkout',
  quick_checkout: 'Quick checkout',
  landing: 'Landing page',
};

export const sourceLabel = (source) => SOURCE_LABELS[source] ?? titleCase(source || 'checkout');