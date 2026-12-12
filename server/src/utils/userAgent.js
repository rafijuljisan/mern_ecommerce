/** Short, human label for a User-Agent header: "Chrome · Windows". Null when there is no header. */
export function describeUserAgent(userAgent) {
  const ua = String(userAgent ?? '');
  if (!ua) return null;

  let browser = null;
  if (/okhttp|dart:|expo|reactnative/i.test(ua)) browser = 'Mobile app';
  else if (/Edg\//.test(ua)) browser = 'Edge';
  else if (/OPR\/|Opera/.test(ua)) browser = 'Opera';
  else if (/Firefox\/|FxiOS/.test(ua)) browser = 'Firefox';
  else if (/Chrome\/|CriOS/.test(ua)) browser = 'Chrome';
  else if (/Safari\//.test(ua)) browser = 'Safari';
  else if (/curl|postman|insomnia|python|axios|node/i.test(ua)) browser = 'Script / API client';

  let os = null;
  if (/Windows/.test(ua)) os = 'Windows';
  else if (/Android/.test(ua)) os = 'Android';
  else if (/iPhone|iPad|iPod/.test(ua)) os = 'iOS';
  else if (/Mac OS X|Macintosh/.test(ua)) os = 'macOS';
  else if (/Linux|X11/.test(ua)) os = 'Linux';

  const label = [browser, os].filter(Boolean).join(' · ');
  return label || ua.slice(0, 40);
}