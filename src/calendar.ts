import {
  addDays,
  createPlainDate,
  daysInMonth,
  differenceInDays,
  isSamePlainDate,
  toEpochDay,
} from './civil';
import type { MonthGridOptions, MonthGridWeek, PlainDate, Weekday } from './types';

export type { MonthGridOptions, MonthGridWeek, Weekday } from './types';

const DAYS_PER_WEEK = 7;

function toWeekday(value: number): Weekday {
  return (((value % DAYS_PER_WEEK) + DAYS_PER_WEEK) % DAYS_PER_WEEK) as Weekday;
}

/** Day of week for a civil date: 0 = Sunday … 6 = Saturday. */
export function getWeekday(date: PlainDate): Weekday {
  // 1970-01-01 was a Thursday (4).
  return toWeekday(toEpochDay(date) + 4);
}

/** Weekday values in display order, starting from `weekStartsOn` (Monday by default). */
export function getWeekdayOrder(weekStartsOn: Weekday = 1): Weekday[] {
  const order: Weekday[] = [];
  for (let offset = 0; offset < DAYS_PER_WEEK; offset += 1) {
    order.push(toWeekday(weekStartsOn + offset));
  }
  return order;
}

/** First day of the week containing `date`. Weeks start on Monday by default. */
export function startOfWeek(date: PlainDate, weekStartsOn: Weekday = 1): PlainDate {
  const offset = toWeekday(getWeekday(date) - weekStartsOn);
  return addDays(date, -offset);
}

/** Last day of the week containing `date`. Weeks start on Monday by default. */
export function endOfWeek(date: PlainDate, weekStartsOn: Weekday = 1): PlainDate {
  return addDays(startOfWeek(date, weekStartsOn), DAYS_PER_WEEK - 1);
}

/** First day of the month containing `date`. */
export function startOfMonth(date: PlainDate): PlainDate {
  return createPlainDate(date.year, date.month, 1);
}

/** Last day of the month containing `date`. */
export function endOfMonth(date: PlainDate): PlainDate {
  return createPlainDate(date.year, date.month, daysInMonth(date.year, date.month));
}

/** First day of the year containing `date`. */
export function startOfYear(date: PlainDate): PlainDate {
  return createPlainDate(date.year, 1, 1);
}

/** Last day of the year containing `date`. */
export function endOfYear(date: PlainDate): PlainDate {
  return createPlainDate(date.year, 12, 31);
}

/** Calendar quarter of `date`: 1 (January–March) through 4 (October–December). */
export function getQuarter(date: PlainDate): 1 | 2 | 3 | 4 {
  return (Math.floor((date.month - 1) / 3) + 1) as 1 | 2 | 3 | 4;
}

/** First day of the quarter containing `date`. */
export function startOfQuarter(date: PlainDate): PlainDate {
  const firstMonth = (getQuarter(date) - 1) * 3 + 1;
  return createPlainDate(date.year, firstMonth, 1);
}

/** Last day of the quarter containing `date`. */
export function endOfQuarter(date: PlainDate): PlainDate {
  const lastMonth = getQuarter(date) * 3;
  return createPlainDate(date.year, lastMonth, daysInMonth(date.year, lastMonth));
}

/** Day of the year for `date`: 1 for 1 January, 365 or 366 for 31 December. */
export function getDayOfYear(date: PlainDate): number {
  return differenceInDays(date, createPlainDate(date.year, 1, 1)) + 1;
}

/** Whether `date` falls on a Saturday or Sunday. */
export function isWeekend(date: PlainDate): boolean {
  const weekday = getWeekday(date);
  return weekday === 0 || weekday === 6;
}

/** Whether two dates fall in the same calendar month and year. */
export function isSameMonth(a: PlainDate, b: PlainDate): boolean {
  return a.year === b.year && a.month === b.month;
}

/** Whether two dates fall in the same calendar year. */
export function isSameYear(a: PlainDate, b: PlainDate): boolean {
  return a.year === b.year;
}

/** Whether two dates fall in the same week, honoring `weekStartsOn` (Monday by default). */
export function isSameWeek(a: PlainDate, b: PlainDate, weekStartsOn: Weekday = 1): boolean {
  return isSamePlainDate(startOfWeek(a, weekStartsOn), startOfWeek(b, weekStartsOn));
}

/**
 * All days from `start` to `end`, inclusive. Returns an empty array when
 * `end` is before `start`.
 */
export function eachDay(start: PlainDate, end: PlainDate): PlainDate[] {
  const count = differenceInDays(end, start);
  if (count < 0) return [];
  const days: PlainDate[] = [];
  for (let offset = 0; offset <= count; offset += 1) {
    days.push(addDays(start, offset));
  }
  return days;
}

interface IsoWeekInfo {
  readonly weekYear: number;
  readonly weekNumber: number;
}

/**
 * ISO 8601 weeks belong to the year that contains their Thursday, so a date in
 * late December can belong to week 1 of the next year and a date in early
 * January to week 52 or 53 of the previous one.
 */
function getIsoWeekInfo(date: PlainDate): IsoWeekInfo {
  const weekday = getWeekday(date);
  const isoWeekday = weekday === 0 ? 7 : weekday; // Monday = 1 … Sunday = 7
  const thursday = addDays(date, 4 - isoWeekday);
  const weekYear = thursday.year;
  const daysSinceNewYear = differenceInDays(thursday, createPlainDate(weekYear, 1, 1));
  return { weekYear, weekNumber: Math.floor(daysSinceNewYear / DAYS_PER_WEEK) + 1 };
}

/** ISO 8601 week number (1–53) for a civil date. */
export function getISOWeekNumber(date: PlainDate): number {
  return getIsoWeekInfo(date).weekNumber;
}

/**
 * ISO 8601 week-numbering year for a civil date. Differs from `date.year` at
 * the edges of the year: 2021-01-01 belongs to week 53 of 2020.
 */
export function getISOWeekYear(date: PlainDate): number {
  return getIsoWeekInfo(date).weekYear;
}

function buildWeek(weekStart: PlainDate): MonthGridWeek {
  const days: PlainDate[] = [];
  for (let offset = 0; offset < DAYS_PER_WEEK; offset += 1) {
    days.push(addDays(weekStart, offset));
  }
  return { days, weekNumber: getISOWeekNumber(weekStart) };
}

/**
 * Builds the weeks shown by a month calendar. Every row starts on
 * `weekStartsOn` and contains seven consecutive days; days outside the month
 * are included so the grid is always rectangular.
 *
 * With `fixedWeeks` the grid is padded to six rows, which keeps the calendar
 * height stable while navigating between months.
 */
export function getMonthGrid(
  year: number,
  month: number,
  options: MonthGridOptions = {},
): MonthGridWeek[] {
  const { weekStartsOn = 1, fixedWeeks = false } = options;
  const firstOfMonth = createPlainDate(year, month, 1);
  const lastOfMonth = endOfMonth(firstOfMonth);
  const gridStart = startOfWeek(firstOfMonth, weekStartsOn);
  const gridEnd = endOfWeek(lastOfMonth, weekStartsOn);

  const totalDays = differenceInDays(gridEnd, gridStart) + 1;
  const weekCount = Math.ceil(totalDays / DAYS_PER_WEEK);

  const weeks: MonthGridWeek[] = [];
  for (let index = 0; index < weekCount; index += 1) {
    weeks.push(buildWeek(addDays(gridStart, index * DAYS_PER_WEEK)));
  }

  while (fixedWeeks && weeks.length < 6) {
    const nextStart = addDays(gridStart, weeks.length * DAYS_PER_WEEK);
    weeks.push(buildWeek(nextStart));
  }

  return weeks;
}
