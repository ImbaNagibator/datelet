import { describe, expect, it } from 'vitest';
import {
  addWeeks,
  createPlainDate,
  differenceInDays,
  differenceInMonths,
  differenceInWeeks,
  differenceInYears,
  isSameDay,
  isValidPlainDate,
  maxDate,
  minDate,
  today,
} from './civil';
import {
  endOfQuarter,
  endOfYear,
  getDayOfYear,
  getQuarter,
  isSameMonth,
  isSameWeek,
  isSameYear,
  isWeekend,
  startOfQuarter,
  startOfYear,
} from './calendar';

const d = (year: number, month: number, day: number) => createPlainDate(year, month, day);

describe('added civil date helpers', () => {
  it('adds weeks and rejects fractional week counts', () => {
    expect(addWeeks(d(2026, 3, 12), 2)).toEqual(d(2026, 3, 26));
    expect(addWeeks(d(2026, 3, 12), -1)).toEqual(d(2026, 3, 5));
    expect(addWeeks(d(2026, 12, 29), 1)).toEqual(d(2027, 1, 5));
    expect(() => addWeeks(d(2026, 3, 12), 1.5)).toThrow(RangeError);
  });

  it('aliases isSameDay and compares dates', () => {
    expect(isSameDay(d(2026, 3, 12), d(2026, 3, 12))).toBe(true);
    expect(isSameDay(d(2026, 3, 12), d(2026, 3, 13))).toBe(false);
  });

  it('computes whole weeks, months and years in both directions', () => {
    expect(differenceInWeeks(d(2026, 3, 26), d(2026, 3, 12))).toBe(2);
    expect(differenceInWeeks(d(2026, 3, 12), d(2026, 3, 26))).toBe(-2);
    expect(differenceInWeeks(d(2026, 3, 18), d(2026, 3, 12))).toBe(0);

    expect(differenceInMonths(d(2026, 2, 28), d(2026, 1, 31))).toBe(1);
    expect(differenceInMonths(d(2026, 3, 1), d(2026, 1, 31))).toBe(1);
    expect(differenceInMonths(d(2026, 3, 31), d(2026, 1, 31))).toBe(2);
    expect(differenceInMonths(d(2026, 1, 31), d(2026, 3, 31))).toBe(-2);
    expect(differenceInMonths(d(2026, 3, 12), d(2026, 3, 12))).toBe(0);
    expect(differenceInMonths(d(2025, 12, 15), d(2026, 1, 15))).toBe(-1);

    expect(differenceInYears(d(2025, 2, 28), d(2024, 2, 29))).toBe(1);
    expect(differenceInYears(d(2025, 2, 27), d(2024, 2, 29))).toBe(0);
    expect(differenceInYears(d(2024, 2, 29), d(2025, 2, 28))).toBe(-1);
    expect(differenceInYears(d(2026, 3, 12), d(2026, 3, 12))).toBe(0);
  });

  it('returns the earliest and latest date and rejects empty calls', () => {
    const a = d(2026, 3, 12);
    const b = d(2025, 12, 31);
    const c = d(2026, 3, 13);
    expect(minDate(a, b, c)).toBe(b);
    expect(maxDate(a, b, c)).toBe(c);
    expect(minDate(a)).toBe(a);
    expect(maxDate(a)).toBe(a);
    expect(() => minDate()).toThrow(RangeError);
    expect(() => maxDate()).toThrow(RangeError);
  });

  it('today returns the local civil date', () => {
    const now = new Date();
    const result = today();
    expect(isValidPlainDate(result)).toBe(true);
    const localToday = d(now.getFullYear(), now.getMonth() + 1, now.getDate());
    expect(Math.abs(differenceInDays(result, localToday))).toBeLessThanOrEqual(1);
  });
});

describe('added calendar helpers', () => {
  it('finds year boundaries', () => {
    expect(startOfYear(d(2026, 7, 4))).toEqual(d(2026, 1, 1));
    expect(endOfYear(d(2026, 7, 4))).toEqual(d(2026, 12, 31));
    expect(endOfYear(d(2024, 2, 29))).toEqual(d(2024, 12, 31));
  });

  it('finds quarters and their boundaries', () => {
    const samples: Array<[number, 1 | 2 | 3 | 4, [number, number], [number, number]]> = [
      [1, 1, [1, 1], [3, 31]],
      [2, 1, [1, 1], [3, 31]],
      [3, 1, [1, 1], [3, 31]],
      [5, 2, [4, 1], [6, 30]],
      [8, 3, [7, 1], [9, 30]],
      [11, 4, [10, 1], [12, 31]],
      [12, 4, [10, 1], [12, 31]],
    ];
    for (const [month, quarter, [startMonth, startDay], [endMonth, endDay]] of samples) {
      const date = d(2026, month, 15);
      expect(getQuarter(date)).toBe(quarter);
      expect(startOfQuarter(date)).toEqual(d(2026, startMonth, startDay));
      expect(endOfQuarter(date)).toEqual(d(2026, endMonth, endDay));
    }
  });

  it('counts the day of the year and detects weekends', () => {
    expect(getDayOfYear(d(2026, 1, 1))).toBe(1);
    expect(getDayOfYear(d(2026, 12, 31))).toBe(365);
    expect(getDayOfYear(d(2024, 12, 31))).toBe(366);
    expect(isWeekend(d(2026, 3, 14))).toBe(true); // Saturday
    expect(isWeekend(d(2026, 3, 15))).toBe(true); // Sunday
    expect(isWeekend(d(2026, 3, 13))).toBe(false); // Friday
  });

  it('compares months, years and weeks', () => {
    expect(isSameMonth(d(2026, 3, 1), d(2026, 3, 31))).toBe(true);
    expect(isSameMonth(d(2026, 3, 31), d(2026, 4, 1))).toBe(false);
    expect(isSameMonth(d(2025, 3, 1), d(2026, 3, 1))).toBe(false);
    expect(isSameYear(d(2026, 1, 1), d(2026, 12, 31))).toBe(true);
    expect(isSameYear(d(2026, 12, 31), d(2027, 1, 1))).toBe(false);

    // 2026-03-15 is a Sunday, 2026-03-16 is the next Monday.
    expect(isSameWeek(d(2026, 3, 9), d(2026, 3, 15))).toBe(true);
    expect(isSameWeek(d(2026, 3, 15), d(2026, 3, 16))).toBe(false);
    expect(isSameWeek(d(2026, 3, 14), d(2026, 3, 15), 0)).toBe(false);
    expect(isSameWeek(d(2026, 3, 15), d(2026, 3, 21), 0)).toBe(true);
  });
});
