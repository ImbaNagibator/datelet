import { describe, expect, it } from 'vitest';
import {
  eachDay,
  endOfMonth,
  endOfWeek,
  getISOWeekNumber,
  getISOWeekYear,
  getMonthGrid,
  getWeekday,
  getWeekdayOrder,
  startOfMonth,
  startOfWeek,
  type MonthGridWeek,
} from './calendar';
import { addDays, createPlainDate, toISODateString } from './civil';
import type { PlainDate } from './types';

const d = (year: number, month: number, day: number) => createPlainDate(year, month, day);
const iso = (date: PlainDate) => toISODateString(date);
const flat = (weeks: MonthGridWeek[]) => weeks.flatMap((week) => week.days);

describe('getWeekday', () => {
  it.each([
    [1970, 1, 1, 4],
    [2000, 1, 1, 6],
    [2026, 12, 19, 6],
    [2026, 12, 20, 0],
    [2026, 12, 21, 1],
    [2024, 2, 29, 4],
  ])('%i-%i-%i is weekday %i', (year, month, day, expected) => {
    expect(getWeekday(d(year, month, day))).toBe(expected);
  });
});

describe('getWeekdayOrder', () => {
  it('starts from Monday by default', () => {
    expect(getWeekdayOrder()).toEqual([1, 2, 3, 4, 5, 6, 0]);
  });

  it('rotates to any first day of the week', () => {
    expect(getWeekdayOrder(0)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(getWeekdayOrder(6)).toEqual([6, 0, 1, 2, 3, 4, 5]);
    expect(getWeekdayOrder(3)).toEqual([3, 4, 5, 6, 0, 1, 2]);
  });
});

describe('week boundaries', () => {
  it('uses Monday as the first day of the week by default', () => {
    // 2026-12-19 is a Saturday.
    expect(iso(startOfWeek(d(2026, 12, 19)))).toBe('2026-12-14');
    expect(iso(endOfWeek(d(2026, 12, 19)))).toBe('2026-12-20');
  });

  it('keeps a Monday as the start of its own week', () => {
    expect(iso(startOfWeek(d(2026, 12, 14)))).toBe('2026-12-14');
    expect(iso(endOfWeek(d(2026, 12, 14)))).toBe('2026-12-20');
  });

  it('moves a Sunday into the week that started on the previous Monday', () => {
    expect(iso(startOfWeek(d(2026, 12, 20)))).toBe('2026-12-14');
  });

  it('supports Sunday and Saturday as the first day of the week', () => {
    expect(iso(startOfWeek(d(2026, 12, 19), 0))).toBe('2026-12-13');
    expect(iso(endOfWeek(d(2026, 12, 19), 0))).toBe('2026-12-19');
    expect(iso(startOfWeek(d(2026, 12, 19), 6))).toBe('2026-12-19');
    expect(iso(endOfWeek(d(2026, 12, 19), 6))).toBe('2026-12-25');
  });

  it('spans the turn of the year', () => {
    // 2027-01-01 is a Friday.
    expect(iso(startOfWeek(d(2027, 1, 1)))).toBe('2026-12-28');
    expect(iso(endOfWeek(d(2027, 1, 1)))).toBe('2027-01-03');
  });
});

describe('month boundaries', () => {
  it('returns the first and last day of the month', () => {
    expect(iso(startOfMonth(d(2024, 2, 15)))).toBe('2024-02-01');
    expect(iso(endOfMonth(d(2024, 2, 15)))).toBe('2024-02-29');
    expect(iso(endOfMonth(d(2026, 2, 15)))).toBe('2026-02-28');
    expect(iso(endOfMonth(d(2026, 12, 15)))).toBe('2026-12-31');
  });
});

describe('eachDay', () => {
  it('returns an inclusive list of days', () => {
    expect(eachDay(d(2026, 12, 30), d(2027, 1, 2)).map(iso)).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ]);
  });

  it('returns a single day for equal bounds', () => {
    expect(eachDay(d(2026, 3, 12), d(2026, 3, 12)).map(iso)).toEqual(['2026-03-12']);
  });

  it('returns an empty array when the end is before the start', () => {
    expect(eachDay(d(2026, 3, 13), d(2026, 3, 12))).toEqual([]);
  });
});

describe('ISO 8601 week numbering', () => {
  it.each([
    ['2021-01-01', 53, 2020],
    ['2020-12-31', 53, 2020],
    ['2020-12-28', 53, 2020],
    ['2021-01-04', 1, 2021],
    ['2024-12-29', 52, 2024],
    ['2024-12-30', 1, 2025],
    ['2024-12-31', 1, 2025],
    ['2025-01-01', 1, 2025],
    ['2026-01-01', 1, 2026],
    ['2026-12-19', 51, 2026],
    ['2026-12-28', 53, 2026],
    ['2026-12-31', 53, 2026],
    ['2027-01-01', 53, 2026],
    ['2027-01-04', 1, 2027],
    ['2028-01-01', 52, 2027],
    ['2029-01-01', 1, 2029],
  ])('%s is week %i of %i', (dateString, week, weekYear) => {
    const [year, month, day] = dateString.split('-').map(Number) as [number, number, number];
    const date = d(year, month, day);
    expect(getISOWeekNumber(date)).toBe(week);
    expect(getISOWeekYear(date)).toBe(weekYear);
  });

  it('never returns a week number outside 1–53 across a full 28-year cycle', () => {
    for (let year = 2000; year <= 2028; year += 1) {
      for (let month = 1; month <= 12; month += 1) {
        for (const day of [1, 4, 15, 28]) {
          const week = getISOWeekNumber(d(year, month, day));
          expect(week).toBeGreaterThanOrEqual(1);
          expect(week).toBeLessThanOrEqual(53);
        }
      }
    }
  });
});

describe('getMonthGrid', () => {
  it('builds five Monday-first weeks for February 2024', () => {
    const weeks = getMonthGrid(2024, 2);
    expect(weeks).toHaveLength(5);
    expect(weeks.map((week) => iso(week.days[0]!))).toEqual([
      '2024-01-29',
      '2024-02-05',
      '2024-02-12',
      '2024-02-19',
      '2024-02-26',
    ]);
    expect(weeks.map((week) => iso(week.days[6]!))).toEqual([
      '2024-02-04',
      '2024-02-11',
      '2024-02-18',
      '2024-02-25',
      '2024-03-03',
    ]);
    expect(weeks.map((week) => week.weekNumber)).toEqual([5, 6, 7, 8, 9]);
  });

  it('keeps every week at seven consecutive days starting on weekStartsOn', () => {
    const weeks = getMonthGrid(2026, 12);
    const days = flat(weeks);
    for (const week of weeks) {
      expect(week.days).toHaveLength(7);
      expect(getWeekday(week.days[0]!)).toBe(1);
    }
    for (let index = 1; index < days.length; index += 1) {
      const previous = days[index - 1]!;
      const current = days[index]!;
      expect(iso(current)).toBe(iso(addDays(previous, 1)));
      expect(getWeekday(current)).toBe((getWeekday(previous) + 1) % 7);
    }
    expect(iso(days[0]!)).toBe('2026-11-30');
    expect(iso(days[days.length - 1]!)).toBe('2027-01-03');
  });

  it('returns a four-week grid for a 28-day February that starts on Monday', () => {
    // 2027-02-01 is a Monday and February 2027 has 28 days.
    const weeks = getMonthGrid(2027, 2);
    expect(weeks).toHaveLength(4);
    expect(iso(weeks[0]!.days[0]!)).toBe('2027-02-01');
    expect(iso(weeks[3]!.days[6]!)).toBe('2027-02-28');
    expect(weeks.map((week) => week.weekNumber)).toEqual([5, 6, 7, 8]);
  });

  it('pads to six weeks with fixedWeeks without gaps', () => {
    const regular = getMonthGrid(2027, 2);
    const fixed = getMonthGrid(2027, 2, { fixedWeeks: true });
    expect(fixed).toHaveLength(6);
    expect(fixed.slice(0, regular.length)).toEqual(regular);
    expect(iso(fixed[4]!.days[0]!)).toBe('2027-03-01');
    expect(iso(fixed[5]!.days[6]!)).toBe('2027-03-14');
    expect(fixed.map((week) => week.weekNumber)).toEqual([5, 6, 7, 8, 9, 10]);

    const leapFebruary = getMonthGrid(2024, 2, { fixedWeeks: true });
    expect(leapFebruary).toHaveLength(6);
    expect(iso(leapFebruary[5]!.days[6]!)).toBe('2024-03-10');
  });

  it('supports a Sunday start and labels weeks by their first day', () => {
    const weeks = getMonthGrid(2024, 2, { weekStartsOn: 0 });
    expect(weeks).toHaveLength(5);
    expect(iso(weeks[0]!.days[0]!)).toBe('2024-01-28');
    expect(iso(weeks[0]!.days[6]!)).toBe('2024-02-03');
    expect(iso(weeks[4]!.days[6]!)).toBe('2024-03-02');
    expect(weeks.map((week) => week.weekNumber)).toEqual([4, 5, 6, 7, 8]);
    for (const week of weeks) {
      expect(getWeekday(week.days[0]!)).toBe(0);
    }
  });

  it('handles a December that spills into the next year', () => {
    const weeks = getMonthGrid(2026, 12);
    expect(weeks).toHaveLength(5);
    expect(iso(weeks[0]!.days[0]!)).toBe('2026-11-30');
    expect(iso(weeks[4]!.days[6]!)).toBe('2027-01-03');
  });

  it('rejects months outside 1–12', () => {
    expect(() => getMonthGrid(2026, 0)).toThrow(RangeError);
    expect(() => getMonthGrid(2026, 13)).toThrow(RangeError);
  });
});
