import { createPlainDate, fromISODateString, isValidPlainDate, toISODateString } from './civil';
import type { PlainDate, PlainDateTime, PlainTime } from './types';

const MS_PER_SECOND = 1000;
const MS_PER_MINUTE = 60 * MS_PER_SECOND;
const MS_PER_HOUR = 60 * MS_PER_MINUTE;
const MS_PER_DAY = 24 * MS_PER_HOUR;

function assertInteger(value: number, name: string): void {
  if (!Number.isInteger(value)) {
    throw new RangeError(`${name} must be an integer, received ${value}.`);
  }
}

function assertRange(value: number, min: number, max: number, name: string): void {
  assertInteger(value, name);
  if (value < min || value > max) {
    throw new RangeError(`${name} must be between ${min} and ${max}, received ${value}.`);
  }
}

function pad(value: number, length: number): string {
  return String(value).padStart(length, '0');
}

/**
 * Creates a validated wall-clock time. Throws `RangeError` for non-integers or
 * out-of-range components (hour 0–23, minute/second 0–59, millisecond 0–999).
 */
export function createPlainTime(hour: number, minute = 0, second = 0, millisecond = 0): PlainTime {
  assertRange(hour, 0, 23, 'Hour');
  assertRange(minute, 0, 59, 'Minute');
  assertRange(second, 0, 59, 'Second');
  assertRange(millisecond, 0, 999, 'Millisecond');
  return { hour, minute, second, millisecond };
}

/** Checks that a wall-clock time has integer, in-range components. */
export function isValidPlainTime(time: PlainTime): boolean {
  const { hour, minute, second = 0, millisecond = 0 } = time;
  return (
    Number.isInteger(hour) &&
    hour >= 0 &&
    hour <= 23 &&
    Number.isInteger(minute) &&
    minute >= 0 &&
    minute <= 59 &&
    Number.isInteger(second) &&
    second >= 0 &&
    second <= 59 &&
    Number.isInteger(millisecond) &&
    millisecond >= 0 &&
    millisecond <= 999
  );
}

/**
 * Creates a civil date-time after validating both the calendar date and the
 * wall-clock time. Time components default to 00:00:00.000.
 */
export function createPlainDateTime(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
  millisecond = 0,
): PlainDateTime {
  const date = createPlainDate(year, month, day);
  const time = createPlainTime(hour, minute, second, millisecond);
  return { ...date, ...time };
}

/** Checks that a date-time has a valid calendar date and wall-clock time. */
export function isValidPlainDateTime(value: PlainDateTime): boolean {
  return isValidPlainDate(value) && isValidPlainTime(value);
}

/**
 * Whether `value` exposes numeric `year`, `month` and `day` fields.
 * Internal helper shared by `format`, `formatLocalized` and `formatRelativeTime`.
 */
export function hasDateFields(value: unknown): value is PlainDate {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as { year?: unknown; month?: unknown; day?: unknown };
  return (
    typeof candidate.year === 'number' &&
    typeof candidate.month === 'number' &&
    typeof candidate.day === 'number'
  );
}

/**
 * Whether `value` exposes numeric `hour` and `minute` fields.
 * Internal helper shared by `format`, `formatLocalized`, `formatRelativeTime` and the parser.
 */
export function hasTimeFields(
  value: unknown,
): value is PlainTime & { readonly hour: number; readonly minute: number } {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as { hour?: unknown; minute?: unknown };
  return typeof candidate.hour === 'number' && typeof candidate.minute === 'number';
}

/** Chronological comparison of two wall-clock times: negative when `a` is earlier. */
export function comparePlainTime(a: PlainTime, b: PlainTime): number {
  if (a.hour !== b.hour) return a.hour - b.hour;
  if (a.minute !== b.minute) return a.minute - b.minute;
  const aSecond = a.second ?? 0;
  const bSecond = b.second ?? 0;
  if (aSecond !== bSecond) return aSecond - bSecond;
  return (a.millisecond ?? 0) - (b.millisecond ?? 0);
}

/** Whether two wall-clock times describe the same time of day. */
export function isSamePlainTime(a: PlainTime, b: PlainTime): boolean {
  return comparePlainTime(a, b) === 0;
}

function plainTimeToMilliseconds(time: PlainTime): number {
  return (
    time.hour * MS_PER_HOUR +
    time.minute * MS_PER_MINUTE +
    (time.second ?? 0) * MS_PER_SECOND +
    (time.millisecond ?? 0)
  );
}

function millisecondsToPlainTime(totalMs: number): PlainTime {
  const wrapped = ((totalMs % MS_PER_DAY) + MS_PER_DAY) % MS_PER_DAY;
  const hour = Math.floor(wrapped / MS_PER_HOUR);
  const minute = Math.floor((wrapped % MS_PER_HOUR) / MS_PER_MINUTE);
  const second = Math.floor((wrapped % MS_PER_MINUTE) / MS_PER_SECOND);
  const millisecond = wrapped % MS_PER_SECOND;
  return { hour, minute, second, millisecond };
}

/** Adds hours to a wall-clock time, wrapping around midnight. */
export function addHours(time: PlainTime, amount: number): PlainTime {
  assertInteger(amount, 'Amount');
  return millisecondsToPlainTime(plainTimeToMilliseconds(time) + amount * MS_PER_HOUR);
}

/** Adds minutes to a wall-clock time, wrapping around midnight. */
export function addMinutes(time: PlainTime, amount: number): PlainTime {
  assertInteger(amount, 'Amount');
  return millisecondsToPlainTime(plainTimeToMilliseconds(time) + amount * MS_PER_MINUTE);
}

/** Adds seconds to a wall-clock time, wrapping around midnight. */
export function addSeconds(time: PlainTime, amount: number): PlainTime {
  assertInteger(amount, 'Amount');
  return millisecondsToPlainTime(plainTimeToMilliseconds(time) + amount * MS_PER_SECOND);
}

/** Options accepted by `toISOTimeString` and `toISODateTimeString`. */
export interface ISOTimeOptions {
  /**
   * Smallest unit to include: `minute` for `HH:mm`, `second` for `HH:mm:ss`
   * or `millisecond` for `HH:mm:ss.SSS`. @default 'second'
   */
  readonly precision?: 'minute' | 'second' | 'millisecond';
}

/**
 * Formats a wall-clock time as an ISO 8601 time string: `HH:mm`,
 * `HH:mm:ss` (default) or `HH:mm:ss.SSS`.
 */
export function toISOTimeString(time: PlainTime, options: ISOTimeOptions = {}): string {
  const { precision = 'second' } = options;
  const base = `${pad(time.hour, 2)}:${pad(time.minute, 2)}`;
  if (precision === 'minute') return base;
  const withSeconds = `${base}:${pad(time.second ?? 0, 2)}`;
  if (precision === 'second') return withSeconds;
  return `${withSeconds}.${pad(time.millisecond ?? 0, 3)}`;
}

/**
 * Strictly parses `HH:mm`, `HH:mm:ss` or `HH:mm:ss.SSS`. Returns `null` for
 * anything else, including out-of-range components such as `24:00` or `12:60`.
 */
export function fromISOTimeString(iso: string): PlainTime | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(?:\.(\d{3}))?)?$/.exec(iso);
  if (!match) return null;
  const [, hour, minute, second, millisecond] = match;
  if (hour === undefined || minute === undefined) return null;
  return createPlainTime(
    Number(hour),
    Number(minute),
    second === undefined ? 0 : Number(second),
    millisecond === undefined ? 0 : Number(millisecond),
  );
}

/** Formats a date-time as an ISO 8601 string: `YYYY-MM-DDTHH:mm:ss` by default. */
export function toISODateTimeString(datetime: PlainDateTime, options: ISOTimeOptions = {}): string {
  return `${toISODateString(datetime)}T${toISOTimeString(datetime, options)}`;
}

/**
 * Parses `YYYY-MM-DDTHH:mm[:ss[.SSS]]`. Returns `null` for malformed or
 * impossible values such as `2026-02-30T10:00`.
 */
export function fromISODateTimeString(iso: string): PlainDateTime | null {
  const match = /^(\d{4}-\d{2}-\d{2})T(.+)$/.exec(iso);
  if (!match) return null;
  const [, rawDate, rawTime] = match;
  if (rawDate === undefined || rawTime === undefined) return null;
  const date = fromISODateString(rawDate);
  const time = fromISOTimeString(rawTime);
  if (!date || !time) return null;
  return { ...date, ...time };
}
