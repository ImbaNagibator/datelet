/**
 * Reference `Date` at a given wall-clock time on a civil date, expressed in UTC.
 * Formatting operates on UTC parts with an explicit `timeZone: 'UTC'`, so the
 * machine's zone never leaks into the output.
 */
export function utcReferenceDateTime(
  year: number,
  month: number,
  day: number,
  hour = 12,
  minute = 0,
  second = 0,
  millisecond = 0,
): Date {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(hour, minute, second, millisecond);
  return date;
}

/**
 * Reference `Date` at noon UTC for a civil date. Noon keeps the calendar day
 * away from any historic midnight offset changes in the data tables.
 */
export function utcReferenceDate(year: number, month: number, day: number): Date {
  return utcReferenceDateTime(year, month, day, 12);
}
