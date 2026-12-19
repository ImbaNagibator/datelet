import { describe, expect, it } from 'vitest';
import {
  MAX_YEAR,
  MIN_YEAR,
  addDays,
  addMonths,
  addYears,
  comparePlainDate,
  createPlainDate,
  dateFromPlainDate,
  daysInMonth,
  differenceInDays,
  fromEpochDay,
  fromISODateString,
  isAfterPlainDate,
  isBeforePlainDate,
  isLeapYear,
  isSamePlainDate,
  isValidPlainDate,
  plainDateFromDate,
  toEpochDay,
  toISODateString,
} from './civil';

const d = (year: number, month: number, day: number) => createPlainDate(year, month, day);
const iso = (year: number, month: number, day: number) => toISODateString(d(year, month, day));

describe('isLeapYear', () => {
  it('follows the Gregorian rule', () => {
    expect(isLeapYear(2024)).toBe(true);
    expect(isLeapYear(2023)).toBe(false);
    expect(isLeapYear(2000)).toBe(true);
    expect(isLeapYear(1900)).toBe(false);
    expect(isLeapYear(2100)).toBe(false);
  });
});

describe('daysInMonth', () => {
  it('returns the length of each month', () => {
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2023, 2)).toBe(28);
    expect(daysInMonth(2026, 4)).toBe(30);
    expect(daysInMonth(2026, 12)).toBe(31);
  });

  it('rejects months outside 1–12 and non-integers', () => {
    expect(() => daysInMonth(2026, 0)).toThrow(RangeError);
    expect(() => daysInMonth(2026, 13)).toThrow(RangeError);
    expect(() => daysInMonth(2026, 1.5)).toThrow(RangeError);
  });
});

describe('createPlainDate / isValidPlainDate', () => {
  it('creates valid dates', () => {
    expect(createPlainDate(2024, 2, 29)).toEqual({ year: 2024, month: 2, day: 29 });
    expect(createPlainDate(MIN_YEAR, 1, 1)).toEqual({ year: 1, month: 1, day: 1 });
    expect(createPlainDate(MAX_YEAR, 12, 31)).toEqual({ year: 9999, month: 12, day: 31 });
  });

  it.each([
    [2025, 2, 29, 'non-leap Feb 29'],
    [2026, 4, 31, 'April 31'],
    [2026, 13, 1, 'month 13'],
    [2026, 0, 10, 'month 0'],
    [2026, 1, 0, 'day 0'],
    [0, 1, 1, 'year 0'],
    [10000, 1, 1, 'year 10000'],
    [2026.5, 1, 1, 'fractional year'],
    [2026, 1.5, 1, 'fractional month'],
    [2026, 1, 1.5, 'fractional day'],
  ])('throws for %i-%i-%i (%s)', (year, month, day, _label) => {
    expect(() => createPlainDate(year, month, day)).toThrow(RangeError);
    expect(isValidPlainDate({ year, month, day })).toBe(false);
  });

  it('accepts dates that exist', () => {
    expect(isValidPlainDate({ year: 2024, month: 2, day: 29 })).toBe(true);
    expect(isValidPlainDate({ year: 2025, month: 2, day: 28 })).toBe(true);
  });
});

describe('epoch day conversions', () => {
  it('maps known dates to days since 1970-01-01', () => {
    expect(toEpochDay(d(1970, 1, 1))).toBe(0);
    expect(toEpochDay(d(1970, 1, 2))).toBe(1);
    expect(toEpochDay(d(1969, 12, 31))).toBe(-1);
    expect(toEpochDay(d(2000, 1, 1))).toBe(10957);
    expect(toEpochDay(d(2024, 2, 29))).toBe(19782);
    expect(toEpochDay(d(1, 1, 1))).toBe(-719162);
    expect(toEpochDay(d(9999, 12, 31))).toBe(2932896);
  });

  it('round-trips through fromEpochDay', () => {
    const dates = [d(1, 1, 1), d(1900, 2, 28), d(1970, 1, 1), d(2024, 2, 29), d(9999, 12, 31)];
    for (const date of dates) {
      expect(fromEpochDay(toEpochDay(date))).toEqual(date);
    }
  });

  it('rejects values that leave the supported year range or are not integers', () => {
    expect(() => fromEpochDay(-719163)).toThrow(RangeError);
    expect(() => fromEpochDay(2932897)).toThrow(RangeError);
    expect(() => fromEpochDay(1.5)).toThrow(RangeError);
  });
});

describe('comparison helpers', () => {
  it('orders dates chronologically', () => {
    expect(comparePlainDate(d(2025, 12, 31), d(2026, 1, 1))).toBeLessThan(0);
    expect(comparePlainDate(d(2026, 1, 2), d(2026, 1, 1))).toBeGreaterThan(0);
    expect(comparePlainDate(d(2026, 3, 12), d(2026, 3, 12))).toBe(0);
  });

  it('implements equality, before and after', () => {
    expect(isSamePlainDate(d(2026, 3, 12), d(2026, 3, 12))).toBe(true);
    expect(isSamePlainDate(d(2026, 3, 12), d(2026, 3, 13))).toBe(false);
    expect(isBeforePlainDate(d(2026, 3, 12), d(2026, 3, 13))).toBe(true);
    expect(isBeforePlainDate(d(2026, 3, 12), d(2026, 3, 12))).toBe(false);
    expect(isAfterPlainDate(d(2026, 3, 13), d(2026, 3, 12))).toBe(true);
    expect(isAfterPlainDate(d(2026, 3, 12), d(2026, 3, 12))).toBe(false);
  });
});

describe('addDays', () => {
  it.each([
    [2024, 2, 28, 1, '2024-02-29', 'leap day'],
    [2023, 2, 28, 1, '2023-03-01', 'day after non-leap Feb 28'],
    [2025, 12, 31, 1, '2026-01-01', 'year boundary'],
    [2026, 1, 1, -1, '2025-12-31', 'year boundary backwards'],
    [2024, 3, 1, -1, '2024-02-29', 'leap day backwards'],
    [2026, 3, 12, 0, '2026-03-12', 'zero'],
    [2026, 1, 1, 365, '2027-01-01', 'across a full year'],
  ])('%i-%i-%i + %i days = %s (%s)', (y, m, day, amount, expected) => {
    expect(toISODateString(addDays(d(y, m, day), amount))).toBe(expected);
  });

  it('rejects fractional amounts', () => {
    expect(() => addDays(d(2026, 1, 1), 1.5)).toThrow(RangeError);
  });
});

describe('addMonths / addYears', () => {
  it.each([
    [2026, 1, 31, 1, '2026-02-28', 'clamps to the end of a non-leap February'],
    [2024, 1, 31, 1, '2024-02-29', 'clamps to the end of a leap February'],
    [2026, 3, 31, -1, '2026-02-28', 'clamps when moving backwards'],
    [2026, 12, 15, 1, '2027-01-15', 'crosses into the next year'],
    [2026, 1, 15, -1, '2025-12-15', 'crosses into the previous year'],
    [2026, 5, 10, 0, '2026-05-10', 'zero'],
    [2026, 11, 30, 3, '2027-02-28', 'multiple months with clamping'],
  ])('%i-%i-%i + %i months = %s (%s)', (y, m, day, amount, expected) => {
    expect(toISODateString(addMonths(d(y, m, day), amount))).toBe(expected);
  });

  it('adds years and clamps Feb 29', () => {
    expect(iso(2024, 2, 29)).toBe('2024-02-29');
    expect(toISODateString(addYears(d(2024, 2, 29), 1))).toBe('2025-02-28');
    expect(toISODateString(addYears(d(2024, 2, 29), 4))).toBe('2028-02-29');
    expect(toISODateString(addYears(d(2026, 7, 4), -1))).toBe('2025-07-04');
  });

  it('throws instead of leaving the supported year range', () => {
    expect(() => addMonths(d(9999, 12, 1), 1)).toThrow(RangeError);
    expect(() => addMonths(d(1, 1, 1), -1)).toThrow(RangeError);
  });
});

describe('differenceInDays', () => {
  it('counts whole calendar days between dates', () => {
    expect(differenceInDays(d(2024, 3, 1), d(2024, 2, 28))).toBe(2);
    expect(differenceInDays(d(2025, 1, 1), d(2024, 1, 1))).toBe(366);
    expect(differenceInDays(d(2026, 1, 1), d(2025, 1, 1))).toBe(365);
    expect(differenceInDays(d(2024, 1, 1), d(2025, 1, 1))).toBe(-366);
    expect(differenceInDays(d(2026, 3, 12), d(2026, 3, 12))).toBe(0);
  });

  it('is consistent with addDays', () => {
    const start = d(2026, 10, 25);
    const end = addDays(start, 134);
    expect(differenceInDays(end, start)).toBe(134);
  });
});

describe('Date conversions', () => {
  it('ignores the time of day when reading a local Date', () => {
    expect(plainDateFromDate(new Date(2026, 2, 12, 23, 59, 59))).toEqual(d(2026, 3, 12));
    expect(plainDateFromDate(new Date(2026, 2, 12, 0, 0, 0))).toEqual(d(2026, 3, 12));
  });

  it('throws for an invalid Date', () => {
    expect(() => plainDateFromDate(new Date('not a date'))).toThrow(RangeError);
  });

  it('creates a Date at local midnight', () => {
    const result = dateFromPlainDate(d(2026, 3, 12));
    expect(result.getFullYear()).toBe(2026);
    expect(result.getMonth()).toBe(2);
    expect(result.getDate()).toBe(12);
    expect(result.getHours()).toBe(0);
    expect(result.getMinutes()).toBe(0);
    expect(result.getSeconds()).toBe(0);
    expect(result.getMilliseconds()).toBe(0);
  });
});

describe('ISO date strings', () => {
  it('formats with zero padding', () => {
    expect(toISODateString(d(2026, 3, 5))).toBe('2026-03-05');
    expect(toISODateString(d(42, 1, 1))).toBe('0042-01-01');
    expect(toISODateString(d(9999, 12, 31))).toBe('9999-12-31');
  });

  it('parses strict YYYY-MM-DD strings', () => {
    expect(fromISODateString('2026-03-12')).toEqual(d(2026, 3, 12));
    expect(fromISODateString('2024-02-29')).toEqual(d(2024, 2, 29));
    expect(fromISODateString('0042-01-01')).toEqual(d(42, 1, 1));
  });

  it.each([
    '2026-3-12',
    '12.03.2026',
    '2026-02-30',
    '2025-02-29',
    '2026-03-12T00:00:00',
    '',
    ' 2026-03-12',
  ])('returns null for %j', (input) => {
    expect(fromISODateString(input)).toBeNull();
  });
});
