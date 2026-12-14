/** WhatsApp link from the store setting: a full URL is used as is, a phone number becomes https://wa.me/<digits>. */
export function whatsappHref(value, text) {
  const raw = String(value ?? '').trim();
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) return raw;

  const digits = raw.replace(/\D/g, '');
  if (!digits) return null;
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}

export function telHref(value) {
  const number = String(value ?? '').replace(/[^\d+]/g, '');
  return number ? `tel:${number}` : null;
}
