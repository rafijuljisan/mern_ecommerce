const digits = (value) => String(value ?? '').replace(/\D/g, '');

export const phoneHref = (phone) => `tel:${String(phone ?? '').replace(/[^0-9+]/g, '')}`;

export const whatsappHref = (number) => `https://wa.me/${digits(number)}`;

/** "within 1–3 business days" (or "on the same business day") from the policy settings. */
export function processingRange({ processingMinDays, processingMaxDays }) {
  const high = Math.max(processingMinDays, processingMaxDays);
  if (high === 0) return 'on the same business day';
  if (processingMinDays === high) return `within ${high} business ${high === 1 ? 'day' : 'days'}`;
  return `within ${processingMinDays}–${high} business days`;
}

/**
 * Pulls the map address out of the pasted Google Maps iframe code.
 * Only a google.com/maps/embed address is accepted, and we draw our own iframe instead of injecting HTML.
 */
export function mapEmbedSrc(embed) {
  const match = String(embed ?? '').match(/\ssrc=["'](https:\/\/www\.google\.com\/maps\/embed[^"']*)["']/i);
  return match ? match[1] : null;
}