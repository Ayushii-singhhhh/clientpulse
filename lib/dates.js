export const IST_TIMEZONE = "Asia/Kolkata";

/**
 * Format a UTC Date or ISO string as a date in Asia/Kolkata (e.g. "23 Dec 2026").
 */
export function formatISTDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

/**
 * Format a UTC Date or ISO string as date + time in Asia/Kolkata.
 */
export function formatISTDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

/**
 * Format a task dueDate in Asia/Kolkata: date-only if stored at end-of-day (23:59:59),
 * or date + time if a specific time was set.
 */
export function formatISTDueDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  if (map.hour === "23" && map.minute === "59" && map.second === "59") {
    return formatISTDate(date);
  }

  return formatISTDateTime(date);
}

/**
 * Return "YYYY-MM-DD" in Asia/Kolkata for grouping and date comparisons.
 */
export function getISTDateKey(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/**
 * Convert a UTC Date or ISO string to "YYYY-MM-DDTHH:mm" in Asia/Kolkata
 * for <input type="datetime-local" />.
 */
export function toISTDateTimeLocalInput(value) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return "";

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hour = map.hour === "24" ? "00" : map.hour;
  return `${map.year}-${map.month}-${map.day}T${hour}:${map.minute}`;
}

/**
 * Parse a date string (including naive "YYYY-MM-DD" or "YYYY-MM-DDTHH:mm" in IST)
 * into a UTC Date instance.
 */
export function parseISTInputToUTC(value) {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  const trimmed = String(value).trim();
  if (!trimmed) return null;

  // Date-only input: YYYY-MM-DD -> start of day in IST
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const d = new Date(`${trimmed}T00:00:00+05:30`);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  // Datetime-local without offset: YYYY-MM-DDTHH:mm(:ss)? -> treat as IST
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(trimmed)) {
    const d = new Date(`${trimmed}+05:30`);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const d = new Date(trimmed);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Parse a date-only string ("YYYY-MM-DD") as the end of that day in Asia/Kolkata
 * (23:59:59.999+05:30) so a task due today with no time is not overdue until the day ends.
 */
export function parseISTEndOfDayToUTC(value) {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  const trimmed = String(value).trim();
  if (!trimmed) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const d = new Date(`${trimmed}T23:59:59.999+05:30`);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  return parseISTInputToUTC(trimmed);
}

/**
 * Format a numeric amount in Indian Rupees (INR).
 */
export function formatINR(amount) {
  const numeric = Number(amount);
  if (!Number.isFinite(numeric)) return "₹0";

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(numeric);
}
