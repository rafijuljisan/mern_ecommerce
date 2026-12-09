/** Days an activity entry is kept (Laravel: delete_records_older_than_days = 90). */
const configured = Number(process.env.ACTIVITY_LOG_RETENTION_DAYS);
export const ACTIVITY_RETENTION_DAYS = Number.isFinite(configured) && configured > 0 ? configured : 90;

/** Attributes tried, in order, to name the affected record. */
export const ACTIVITY_NAME_KEYS = ['orderNumber', 'name', 'title', 'sku', 'email'];