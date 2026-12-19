import type { PlainDate } from './types';

/** Smallest supported year (1 CE). */
export const MIN_YEAR = 1;

/** Largest supported year (9999 CE). */
export const MAX_YEAR = 9999;

const MS_PER_DAY = 86_400_000;

function assertInteger(value: number, name: string): void {
  if (!Number.isInteger(value)) {
    throw new RangeError(`${name} must be an integer, received ${value}.`);
  }
}

function assertYearInRange(year: number): void {
  if (year < MIN_YEAR || year > MAX_YEAR) {
    throw new RangeError(`Year must be between ${MIN_YEAR} and ${MAX_YEAR}, received ${year}.`);
  }
}

function pad(value: number, length: number): string {
  return String(value).padStart(length, '0');
}

/** Whether `year` is a leap year in the proleptic Gregorian calendar. */
export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/** Number of days in a month. `month` is 1-based. */
export function daysInMonth(year: number, month: number): number {
  assertInteger(month, 'Month');
  if (month < 1 || month > 12) {
    throw new RangeError(`Month must be between 1 and 12, received ${month}.`);
  }
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31;
}

/** Checks that every component is an integer and that the day exists in its month. */
export function isValidPlainDate(date: PlainDate): boolean {
  const { year, month, day } = date;
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (year < MIN_YEAR || year > MAX_YEAR || month < 1 || month > 12) return false;
  return day >= 1 && day <= daysInMonth(year, month);
}

/**
 * Creates a civil date after validating it. Throws a `RangeError` for
 * impossible dates such as 2025-02-29 or 2026-13-01.
 */
export function createPlainDate(year: number, month: number, day: number): PlainDate {
  assertInteger(year, 'Year');
  assertInteger(month, 'Month');
  assertInteger(day, 'Day');
  assertYearInRange(year);
  if (month < 1 || month > 12) {
    throw new RangeError(`Month must be between 1 and 12, received ${month}.`);
  }
  const maxDay = daysInMonth(year, month);
  if (day < 1 || day > maxDay) {
    throw new RangeError(
      `Day must be between 1 and ${maxDay} for ${pad(year, 4)}-${pad(month, 2)}, received ${day}.`,
    );
  }
  return { year, month, day };
}

/** Days since 1970-01-01 for a civil date. Negative before the epoch. */
export function toEpochDay(date: PlainDate): number {
  const shifted = new Date(0);
  shifted.setUTCFullYear(date.year, date.month - 1, date.day);
  return Math.round(shifted.getTime() / MS_PER_DAY);
}

/** Inverse of `toEpochDay`. Throws a `RangeError` when the result leaves years 1–9999. */
export function fromEpochDay(epochDay: number): PlainDate {
  assertInteger(epochDay, 'Epoch day');
  const date = new Date(epochDay * MS_PER_DAY);
  const year = date.getUTCFullYear();
  assertYearInRange(year);
  return { year, month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

/** Chronological comparison: negative when `a` is earlier, positive when `b` is earlier. */
export function comparePlainDate(a: PlainDate, b: PlainDate): number {
  if (a.year !== b.year) return a.year - b.year;
  if (a.month !== b.month) return a.month - b.month;
  return a.day - b.day;
}

/** Whether two civil dates fall on the same calendar day. */
export function isSamePlainDate(a: PlainDate, b: PlainDate): boolean {
  return a.year === b.year && a.month === b.month && a.day === b.day;
}

/** Alias of `isSamePlainDate` for a familiar date-fns-style name. */
export function isSameDay(a: PlainDate, b: PlainDate): boolean {
  return isSamePlainDate(a, b);
}

/** Whether `a` falls before `b` chronologically. */
export function isBeforePlainDate(a: PlainDate, b: PlainDate): boolean {
  return comparePlainDate(a, b) < 0;
}

/** Whether `a` falls after `b` chronologically. */
export function isAfterPlainDate(a: PlainDate, b: PlainDate): boolean {
  return comparePlainDate(a, b) > 0;
}

/** Adds a number of calendar days. Negative amounts move backwards. */
export function addDays(date: PlainDate, amount: number): PlainDate {
  assertInteger(amount, 'Amount');
  return fromEpochDay(toEpochDay(date) + amount);
}

/**
 * Adds a number of calendar months. The day is clamped to the length of the
 * target month: Jan 31 + 1 month = Feb 28 (or Feb 29 in a leap year).
 */
export function addMonths(date: PlainDate, amount: number): PlainDate {
  assertInteger(amount, 'Amount');
  const totalMonths = date.year * 12 + (date.month - 1) + amount;
  const year = Math.floor(totalMonths / 12);
  const month = totalMonths - year * 12 + 1;
  const day = Math.min(date.day, daysInMonth(year, month));
  return createPlainDate(year, month, day);
}

/** Adds a number of years, clamping Feb 29 to Feb 28 in non-leap years. */
export function addYears(date: PlainDate, amount: number): PlainDate {
  assertInteger(amount, 'Amount');
  return addMonths(date, amount * 12);
}

/** Adds a number of calendar weeks (seven days each). */
export function addWeeks(date: PlainDate, amount: number): PlainDate {
  return addDays(date, amount * 7);
}

/**
 * Whole calendar days from `earlier` to `later`. Positive when `later` is
 * after `earlier`, negative when it is before. A civil date has no time zone,
 * so a DST transition can never make this value fractional.
 */
export function differenceInDays(later: PlainDate, earlier: PlainDate): number {
  return toEpochDay(later) - toEpochDay(earlier);
}

/** Whole seven-day weeks from `earlier` to `later`, truncated toward zero. */
export function differenceInWeeks(later: PlainDate, earlier: PlainDate): number {
  return Math.trunc(differenceInDays(later, earlier) / 7);
}

/**
 * Whole calendar months from `earlier` to `later`, where a month is the step
 * `addMonths` takes. Month ends clamp, so 31 January to 28 February counts as
 * one month. The result is negative when `later` is before `earlier`.
 */
export function differenceInMonths(later: PlainDate, earlier: PlainDate): number {
  const order = comparePlainDate(later, earlier);
  if (order === 0) return 0;
  const start = order > 0 ? earlier : later;
  const end = order > 0 ? later : earlier;
  let months = (end.year - start.year) * 12 + (end.month - start.month);
  if (comparePlainDate(end, addMonths(start, months)) < 0) months -= 1;
  return order > 0 ? months : -months;
}

/**
 * Whole calendar years from `earlier` to `later`, where a year is the step
 * `addYears` takes. 29 February to 28 February counts as one year. The result
 * is negative when `later` is before `earlier`.
 */
export function differenceInYears(later: PlainDate, earlier: PlainDate): number {
  const order = comparePlainDate(later, earlier);
  if (order === 0) return 0;
  const start = order > 0 ? earlier : later;
  const end = order > 0 ? later : earlier;
  let years = end.year - start.year;
  if (comparePlainDate(end, addYears(start, years)) < 0) years -= 1;
  return order > 0 ? years : -years;
}

/** Earliest of the given dates. Throws `RangeError` when called with no dates. */
export function minDate(...dates: PlainDate[]): PlainDate {
  const [first, ...rest] = dates;
  if (!first) throw new RangeError('minDate requires at least one date.');
  return rest.reduce(
    (earliest, date) => (comparePlainDate(date, earliest) < 0 ? date : earliest),
    first,
  );
}

/** Latest of the given dates. Throws `RangeError` when called with no dates. */
export function maxDate(...dates: PlainDate[]): PlainDate {
  const [first, ...rest] = dates;
  if (!first) throw new RangeError('maxDate requires at least one date.');
  return rest.reduce((latest, date) => (comparePlainDate(date, latest) > 0 ? date : latest), first);
}

/** Today's civil date in the local time zone of the running JavaScript environment. */
export function today(): PlainDate {
  const now = new Date();
  return createPlainDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/**
 * Reads the local calendar date of a `Date` object. The time of day is ignored.
 * Throws a `RangeError` for an invalid `Date`.
 */
export function plainDateFromDate(date: Date): PlainDate {
  if (Number.isNaN(date.getTime())) {
    throw new RangeError('Cannot read a plain date from an invalid Date.');
  }
  return createPlainDate(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

/** Creates a `Date` at local midnight on the given civil date. */
export function dateFromPlainDate(date: PlainDate): Date {
  const result = new Date(0);
  result.setFullYear(date.year, date.month - 1, date.day);
  result.setHours(0, 0, 0, 0);
  return result;
}

/** Formats a civil date as `YYYY-MM-DD`. Years are always zero-padded to four digits. */
export function toISODateString(date: PlainDate): string {
  return `${pad(date.year, 4)}-${pad(date.month, 2)}-${pad(date.day, 2)}`;
}

/**
 * Parses a strict `YYYY-MM-DD` string. Returns `null` for anything else,
 * including impossible dates like `2026-02-30`.
 */
export function fromISODateString(iso: string): PlainDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = { year, month, day };
  return isValidPlainDate(date) ? date : null;
}
