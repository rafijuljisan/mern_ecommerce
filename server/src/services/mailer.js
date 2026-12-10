import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let transport = null;

function getTransport() {
  if (!transport) {
    transport = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    });
  }
  return transport;
}

/** True when SMTP_HOST and MAIL_FROM_ADDRESS are set. */
export const isMailEnabled = () => env.mailEnabled;

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);

/**
 * Sends one email. Never throws: returns false when mail is not configured
 * or the SMTP server refuses the message, so callers can fall back gracefully.
 */
export async function sendMail({ to, subject, text, html }) {
  if (!env.mailEnabled) return false;

  try {
    await getTransport().sendMail({
      from: { name: env.MAIL_FROM_NAME, address: env.MAIL_FROM_ADDRESS },
      to,
      subject,
      text,
      html,
    });
    return true;
  } catch (err) {
    console.warn(`Mail to ${to} was not sent:`, err.message);
    return false;
  }
}