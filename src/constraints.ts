import { eachDay } from './calendar';
import { comparePlainDate, differenceInDays, isAfterPlainDate, isBeforePlainDate } from './civil';
import type { PartialDateRange, PlainDate } from './types';

/** Rules that limit which single dates can be picked. */
export interface DateLimitOptions {
  /** Earliest selectable date (inclusive). */
  readonly min?: PlainDate;
  /** Latest selectable date (inclusive). */
  readonly max?: PlainDate;
  /** Fine-grained rule: return `true` to disable a date. */
  readonly isDateDisabled?: (date: PlainDate) => boolean;
}

/** Rules that limit which ranges can be selected. */
export interface RangeLimitOptions extends DateLimitOptions {
  /** Minimum number of nights between the bounds. @default 0 */
  readonly minNights?: number;
  /** Maximum number of nights between the bounds. No limit by default. */
  readonly maxNights?: number;
  /**
   * Whether every day between the bounds must be allowed. Defaults to `true`,
   * so a range cannot jump over a disabled date unless explicitly permitted.
   */
  readonly requireAllDaysAllowed?: boolean;
}

/** Why `validateRange` rejected a range. */
export type RangeInvalidReason =
  'incomplete' | 'reversed' | 'disabled' | 'contains-disabled' | 'too-short' | 'too-long';

/** Result of `validateRange`: valid, or the first reason it failed. */
export type RangeValidationResult =
  { readonly valid: true } | { readonly valid: false; readonly reason: RangeInvalidReason };

/** Outcome of applying a date click to the current range selection. */
export interface RangePickResult {
  /** The range after the click. */
  readonly range: PartialDateRange;
  /** `true` once both bounds are set, meaning a fresh click will start a new selection. */
  readonly complete: boolean;
}

/** Whether a single date passes the `min`, `max` and `isDateDisabled` rules. */
export function isDateAllowed(date: PlainDate, options: DateLimitOptions = {}): boolean {
  const { min, max, isDateDisabled } = options;
  if (min && isBeforePlainDate(date, min)) return false;
  if (max && isAfterPlainDate(date, max)) return false;
  if (isDateDisabled?.(date)) return false;
  return true;
}

/** Clamps a date into the `[min, max]` window. Expects `min` not to be after `max`. */
export function clampDate(
  date: PlainDate,
  limits: Pick<DateLimitOptions, 'min' | 'max'>,
): PlainDate {
  const { min, max } = limits;
  if (min && isBeforePlainDate(date, min)) return min;
  if (max && isAfterPlainDate(date, max)) return max;
  return date;
}

/** Orders a range so `start` is never after `end`. Open bounds stay open. */
export function normalizeRange(range: PartialDateRange): PartialDateRange {
  const { start, end } = range;
  if (start && end && isAfterPlainDate(start, end)) {
    return { start: end, end: start };
  }
  return range;
}

/**
 * Whole nights between the bounds: `end - start` in days. Returns `null` when
 * either bound is missing. A reversed range yields a negative number, and a
 * same-day range yields 0.
 */
export function countNights(range: PartialDateRange): number | null {
  const { start, end } = range;
  if (!start || !end) return null;
  return differenceInDays(end, start);
}

/**
 * Checks a range against the limit options and reports the first problem
 * found: `incomplete`, `reversed`, `disabled` (a bound is not allowed),
 * `contains-disabled` (an interior day is not allowed), `too-short` or
 * `too-long`.
 */
export function validateRange(
  range: PartialDateRange,
  options: RangeLimitOptions = {},
): RangeValidationResult {
  const { minNights = 0, maxNights, requireAllDaysAllowed = true } = options;
  const { start, end } = range;

  if (!start || !end) return { valid: false, reason: 'incomplete' };

  const order = comparePlainDate(start, end);
  if (order > 0) return { valid: false, reason: 'reversed' };

  if (!isDateAllowed(start, options) || !isDateAllowed(end, options)) {
    return { valid: false, reason: 'disabled' };
  }

  if (requireAllDaysAllowed) {
    for (const day of eachDay(start, end)) {
      if (!isDateAllowed(day, options)) return { valid: false, reason: 'contains-disabled' };
    }
  }

  const nights = differenceInDays(end, start);
  if (nights < minNights) return { valid: false, reason: 'too-short' };
  if (maxNights !== undefined && nights > maxNights) return { valid: false, reason: 'too-long' };

  return { valid: true };
}

/** Convenience wrapper around `validateRange(...).valid`. */
export function isRangeAllowed(range: PartialDateRange, options: RangeLimitOptions = {}): boolean {
  return validateRange(range, options).valid;
}

/**
 * Every day covered by a complete, ordered range, both bounds included.
 * Returns an empty array when the range is incomplete or reversed.
 */
export function getRangeDays(range: PartialDateRange): PlainDate[] {
  const { start, end } = range;
  if (!start || !end || isAfterPlainDate(start, end)) return [];
  return eachDay(start, end);
}

/**
 * Whether `date` falls inside the range, bounds included. Open bounds do not
 * restrict that side, which makes the helper usable with half-selected ranges.
 * A complete range whose start is after its end matches nothing.
 */
export function isDateInRange(date: PlainDate, range: PartialDateRange): boolean {
  const { start, end } = range;
  if (start && end && isAfterPlainDate(start, end)) return false;
  if (start && isBeforePlainDate(date, start)) return false;
  if (end && isAfterPlainDate(date, end)) return false;
  return true;
}

/**
 * State transition for range selection after the user picks a date.
 *
 * - With no selection, or after a completed range, the click starts a new range.
 * - With only a start bound, the second click completes it. Clicking earlier
 *   than the start swaps the bounds so the range is always ordered.
 */
export function nextRangeOnSelect(current: PartialDateRange, picked: PlainDate): RangePickResult {
  const { start, end } = current;

  if (!start || end) {
    return { range: { start: picked, end: null }, complete: false };
  }

  if (isBeforePlainDate(picked, start)) {
    return { range: { start: picked, end: start }, complete: true };
  }

  return { range: { start, end: picked }, complete: true };
}
