export const MAX_FILES = 5;
export const MAX_FILE_MB = 10;

const TZ = 'Asia/Dhaka';
const time = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: 'numeric', minute: '2-digit', hour12: true });
const day = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: 'numeric', month: 'short' });
const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: TZ });

const isToday = (date) => dayKey.format(date) === dayKey.format(new Date());

/** Inside a thread: "3:05 pm" today, "9 Dec, 3:05 pm" otherwise. */
export function formatChatTime(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  return isToday(date) ? time.format(date) : `${day.format(date)}, ${time.format(date)}`;
}

/** In the conversation list: the time today, the date otherwise. */
export function formatListTime(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  return isToday(date) ? time.format(date) : day.format(date);
}

export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}