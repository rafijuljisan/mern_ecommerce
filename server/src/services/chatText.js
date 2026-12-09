import { limitText } from '../utils/text.js';

export const MAX_BODY = 4000;
export const MAX_MENTIONS = 20;

/** Tokens stored inside a message body:  @[Display Name](user:12)  #[ORDER-NUMBER](order:157)  (a fresh regex per use) */
export const mentionRegex = () => /([@#])\[([^\]\r\n]{1,100})\]\((user|order):(\d+)\)/gu;

/** Escapes text for a RegExp (safe with the `u` flag too). */
export const escapePattern = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** PHP (int) cast: "12abc" -> 12, junk -> 0. */
export const phpInt = (value) => {
  const n = parseInt(value, 10);
  return Number.isFinite(n) ? n : 0;
};

export const charCount = (text) => Array.from(String(text ?? '')).length;

/** Normalises line breaks, drops control characters, trims. */
export function clean(body) {
  return String(body ?? '')
    .replace(/\r\n|\r/g, '\n')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '') // eslint-disable-line no-control-regex
    .trim();
}

/** Splits a stored body into text / user / order segments. */
export function segments(body) {
  const text = String(body ?? '');
  const out = [];
  let last = 0;

  for (const match of text.matchAll(mentionRegex())) {
    if (match.index > last) out.push({ type: 'text', value: text.slice(last, match.index) });
    out.push({ type: match[3], id: Number(match[4]), label: match[2] });
    last = match.index + match[0].length;
  }
  if (last < text.length) out.push({ type: 'text', value: text.slice(last) });
  return out;
}

/** Stored body -> composer text + mention list (for editing). */
export function decodeForEdit(body) {
  const mentions = [];
  const text = String(body ?? '').replace(mentionRegex(), (_all, prefix, label, type, id) => {
    mentions.push({ type, id: Number(id), label });
    return prefix + label;
  });
  return { text, mentions };
}

export const plainText = (body) => String(body ?? '').replace(mentionRegex(), (_all, prefix, label) => prefix + label);

export function initials(name) {
  const letters = String(name ?? '')
    .trim()
    .split(/\s+/u)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join('');
  return (letters || '?').toUpperCase();
}

/** One-line preview of the latest message in the conversation list. */
export function previewOf({ latest, isGroup, mine, senderName }) {
  if (!latest) return 'No messages yet';

  const plain = plainText(latest.body).trim();
  const text = plain !== '' ? limitText(plain.replaceAll('\n', ' '), 60, '...') : 'Attachment';

  if (mine) return `You: ${text}`;
  if (isGroup && senderName) return `${senderName.split(' ')[0]}: ${text}`;
  return text;
}