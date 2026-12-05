const int = (name, fallback) => {
  const n = Number.parseInt(process.env[name] ?? '', 10);
  return Number.isFinite(n) ? n : fallback;
};

/** Port of Laravel's config/antifraud.php (same environment variable names). */
export const antifraud = {
  // Orders allowed from one IP within the window before the order is flagged
  ipOrderLimit: int('ANTIFRAUD_IP_ORDER_LIMIT', 3),
  ipOrderWindowHours: int('ANTIFRAUD_IP_ORDER_WINDOW_HOURS', 24),
  // Same phone + address within this many minutes counts as a duplicate
  duplicateWindowMinutes: int('ANTIFRAUD_DUPLICATE_WINDOW_MINUTES', 10),
  // Checkout submit rate limit (per IP)
  rateLimitAttempts: int('ANTIFRAUD_RATE_LIMIT_ATTEMPTS', 5),
  rateLimitDecaySeconds: int('ANTIFRAUD_RATE_LIMIT_DECAY_SECONDS', 60),
};