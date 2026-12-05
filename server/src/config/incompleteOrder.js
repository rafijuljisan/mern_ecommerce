/**
 * Structured call outcomes for incomplete orders (ported from Orders::CALL_STATUSES).
 * attempt = a real contact attempt, so choosing it bumps the attempts counter.
 */
export const CALL_STATUSES = {
  // Start
  not_called: { label: 'Not Contacted', color: 'gray', group: 'Start', attempt: false },
  // Calls
  answered: { label: 'Call Answered', color: 'green', group: 'Calls', attempt: true },
  no_answer: { label: 'No Answer', color: 'amber', group: 'Calls', attempt: true },
  busy: { label: 'Busy', color: 'amber', group: 'Calls', attempt: true },
  switched_off: { label: 'Switched Off', color: 'red', group: 'Calls', attempt: true },
  wrong_number: { label: 'Wrong Number', color: 'red', group: 'Calls', attempt: true },
  call_back_later: { label: 'Call Back Later', color: 'blue', group: 'Calls', attempt: true },
  // Messages
  sms_sent: { label: 'SMS Sent', color: 'sky', group: 'Messages', attempt: true },
  whatsapp_sent: { label: 'WhatsApp Sent', color: 'teal', group: 'Messages', attempt: true },
  messenger_sent: { label: 'Messenger Sent', color: 'purple', group: 'Messages', attempt: true },
  msg_seen: { label: 'Message Seen', color: 'sky', group: 'Messages', attempt: false },
  msg_replied: { label: 'Replied', color: 'green', group: 'Messages', attempt: false },
  msg_no_reply: { label: 'No Reply', color: 'amber', group: 'Messages', attempt: false },
  // Result
  will_order_later: { label: 'Will Order Later', color: 'blue', group: 'Result', attempt: false },
  not_interested: { label: 'Not Interested', color: 'rose', group: 'Result', attempt: false },
  already_ordered: { label: 'Already Ordered', color: 'teal', group: 'Result', attempt: false },
};

export const CALL_STATUS_KEYS = Object.keys(CALL_STATUSES);