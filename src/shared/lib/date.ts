/** Dates from the API are ISO-8601 strings; these format them for display in the user's time zone. */

const DATE = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });
const DATE_TIME = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

/** "2026-12-18T10:00:00Z" → "18 Dec 2026". Unparseable input is returned as-is. */
export function formatDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : DATE.format(date);
}

/** "2026-12-18T10:00:00Z" → "18 Dec 2026, 3:30 pm" (in the viewer's time zone). */
export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : DATE_TIME.format(date);
}

const CALENDAR_DATE = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/**
 * A business date without a time ("2026-11-08", e.g. an invoice date) → "8 Nov 2026". Formatted in
 * UTC on purpose: the date must read the same in every time zone, never shift by a day.
 */
export function formatCalendarDate(value: string | null | undefined): string {
  if (!value) return "—";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;
  const [, year, month, day] = match;
  return CALENDAR_DATE.format(new Date(Date.UTC(Number(year), Number(month) - 1, Number(day))));
}
