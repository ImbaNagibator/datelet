import { describe, expect, it } from 'vitest';
import { createPlainDate, isSamePlainDate, toISODateString } from './civil';
import {
  clampDate,
  countNights,
  getRangeDays,
  isDateAllowed,
  isDateInRange,
  isRangeAllowed,
  nextRangeOnSelect,
  normalizeRange,
  validateRange,
  type RangeLimitOptions,
} from './constraints';
import type { PartialDateRange } from './types';

const d = (year: number, month: number, day: number) => createPlainDate(year, month, day);
const r = (start: string | null, end: string | null): PartialDateRange => ({
  start: start ? parse(start) : null,
  end: end ? parse(end) : null,
});
const parse = (iso: string) => {
  const [year, month, day] = iso.split('-').map(Number) as [number, number, number];
  return createPlainDate(year, month, day);
};
const fmt = (range: PartialDateRange) => ({
  start: range.start ? toISODateString(range.start) : null,
  end: range.end ? toISODateString(range.end) : null,
});

describe('isDateAllowed', () => {
  it('allows everything when no rules are given', () => {
    expect(isDateAllowed(d(2026, 3, 12))).toBe(true);
  });

  it('treats min and max as inclusive', () => {
    const limits = { min: d(2026, 3, 10), max: d(2026, 3, 20) };
    expect(isDateAllowed(d(2026, 3, 9), limits)).toBe(false);
    expect(isDateAllowed(d(2026, 3, 10), limits)).toBe(true);
    expect(isDateAllowed(d(2026, 3, 20), limits)).toBe(true);
    expect(isDateAllowed(d(2026, 3, 21), limits)).toBe(false);
  });

  it('applies a custom predicate', () => {
    const isWeekend = (date: { year: number; month: number; day: number }) =>
      [0, 6].includes(new Date(Date.UTC(date.year, date.month - 1, date.day)).getUTCDay());
    expect(isDateAllowed(d(2026, 12, 19), { isDateDisabled: isWeekend })).toBe(false);
    expect(isDateAllowed(d(2026, 12, 18), { isDateDisabled: isWeekend })).toBe(true);
  });
});

describe('clampDate', () => {
  const min = d(2026, 3, 10);
  const max = d(2026, 3, 20);

  it('returns boundary dates when outside the window', () => {
    expect(clampDate(d(2026, 3, 1), { min, max })).toEqual(min);
    expect(clampDate(d(2026, 4, 1), { min, max })).toEqual(max);
  });

  it('keeps dates inside the window untouched', () => {
    const date = d(2026, 3, 15);
    expect(clampDate(date, { min, max })).toBe(date);
  });

  it('works with a single bound', () => {
    expect(clampDate(d(2099, 1, 1), { max })).toEqual(max);
    expect(clampDate(d(1999, 1, 1), { min })).toEqual(min);
    expect(clampDate(d(2026, 3, 15), {})).toEqual(d(2026, 3, 15));
  });
});

describe('normalizeRange', () => {
  it('swaps reversed bounds', () => {
    expect(fmt(normalizeRange(r('2026-03-20', '2026-03-10')))).toEqual({
      start: '2026-03-10',
      end: '2026-03-20',
    });
  });

  it('keeps ordered ranges and open bounds as they are', () => {
    const ordered = r('2026-03-10', '2026-03-20');
    expect(normalizeRange(ordered)).toBe(ordered);
    expect(fmt(normalizeRange(r('2026-03-10', null)))).toEqual({ start: '2026-03-10', end: null });
    expect(fmt(normalizeRange(r(null, '2026-03-10')))).toEqual({ start: null, end: '2026-03-10' });
  });
});

describe('countNights', () => {
  it('returns null for incomplete ranges', () => {
    expect(countNights(r(null, null))).toBeNull();
    expect(countNights(r('2026-03-10', null))).toBeNull();
    expect(countNights(r(null, '2026-03-10'))).toBeNull();
  });

  it('counts days between the bounds', () => {
    expect(countNights(r('2026-03-10', '2026-03-10'))).toBe(0);
    expect(countNights(r('2026-03-10', '2026-03-13'))).toBe(3);
    expect(countNights(r('2024-02-28', '2024-03-02'))).toBe(3);
    expect(countNights(r('2026-03-13', '2026-03-10'))).toBe(-3);
  });
});

describe('validateRange / isRangeAllowed', () => {
  const limits: RangeLimitOptions = {
    min: d(2026, 3, 1),
    max: d(2026, 3, 31),
    isDateDisabled: (date) => date.month === 3 && date.day === 15,
    minNights: 2,
    maxNights: 7,
  };

  it('accepts a valid range', () => {
    const range = r('2026-03-10', '2026-03-13');
    expect(validateRange(range, limits)).toEqual({ valid: true });
    expect(isRangeAllowed(range, limits)).toBe(true);
  });

  it('reports incomplete and reversed ranges first', () => {
    expect(validateRange(r('2026-03-10', null), limits)).toEqual({
      valid: false,
      reason: 'incomplete',
    });
    expect(validateRange(r(null, null), limits)).toEqual({ valid: false, reason: 'incomplete' });
    expect(validateRange(r('2026-03-13', '2026-03-10'), limits)).toEqual({
      valid: false,
      reason: 'reversed',
    });
  });

  it('reports bounds outside min/max or disabled as "disabled"', () => {
    expect(validateRange(r('2026-02-27', '2026-03-02'), limits)).toEqual({
      valid: false,
      reason: 'disabled',
    });
    expect(validateRange(r('2026-03-30', '2026-04-01'), limits)).toEqual({
      valid: false,
      reason: 'disabled',
    });
    expect(validateRange(r('2026-03-15', '2026-03-18'), limits)).toEqual({
      valid: false,
      reason: 'disabled',
    });
  });

  it('reports interior disabled dates as "contains-disabled"', () => {
    const acrossDisabled = r('2026-03-13', '2026-03-18');
    expect(validateRange(acrossDisabled, limits)).toEqual({
      valid: false,
      reason: 'contains-disabled',
    });
    expect(isRangeAllowed(acrossDisabled, limits)).toBe(false);
  });

  it('lets callers allow jumping over disabled dates', () => {
    expect(
      validateRange(r('2026-03-13', '2026-03-18'), { ...limits, requireAllDaysAllowed: false }),
    ).toEqual({ valid: true });
  });

  it('enforces minNights and maxNights', () => {
    expect(validateRange(r('2026-03-10', '2026-03-11'), limits)).toEqual({
      valid: false,
      reason: 'too-short',
    });
    expect(validateRange(r('2026-03-10', '2026-03-12'), limits)).toEqual({ valid: true });
    expect(validateRange(r('2026-03-01', '2026-03-08'), limits)).toEqual({ valid: true });
    expect(validateRange(r('2026-03-01', '2026-03-09'), limits)).toEqual({
      valid: false,
      reason: 'too-long',
    });
  });

  it('allows same-day ranges unless minNights forbids them', () => {
    const sameDay = r('2026-03-10', '2026-03-10');
    expect(validateRange(sameDay)).toEqual({ valid: true });
    expect(validateRange(sameDay, { minNights: 1 })).toEqual({ valid: false, reason: 'too-short' });
  });

  it('checks bounds before nights', () => {
    expect(validateRange(r('2026-03-15', '2026-03-16'), limits)).toEqual({
      valid: false,
      reason: 'disabled',
    });
  });
});

describe('getRangeDays', () => {
  it('lists both bounds and every day in between', () => {
    expect(getRangeDays(r('2026-12-30', '2027-01-02')).map(toISODateString)).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ]);
  });

  it('returns a single day for a same-day range', () => {
    expect(getRangeDays(r('2026-03-10', '2026-03-10')).map(toISODateString)).toEqual([
      '2026-03-10',
    ]);
  });

  it('returns an empty array for incomplete or reversed ranges', () => {
    expect(getRangeDays(r(null, null))).toEqual([]);
    expect(getRangeDays(r('2026-03-10', null))).toEqual([]);
    expect(getRangeDays(r('2026-03-13', '2026-03-10'))).toEqual([]);
  });
});

describe('isDateInRange', () => {
  it('includes both bounds', () => {
    const range = r('2026-03-10', '2026-03-13');
    expect(isDateInRange(d(2026, 3, 9), range)).toBe(false);
    expect(isDateInRange(d(2026, 3, 10), range)).toBe(true);
    expect(isDateInRange(d(2026, 3, 11), range)).toBe(true);
    expect(isDateInRange(d(2026, 3, 13), range)).toBe(true);
    expect(isDateInRange(d(2026, 3, 14), range)).toBe(false);
  });

  it('treats missing bounds as open', () => {
    expect(isDateInRange(d(2026, 3, 13), r('2026-03-10', null))).toBe(true);
    expect(isDateInRange(d(2026, 3, 9), r('2026-03-10', null))).toBe(false);
    expect(isDateInRange(d(2026, 3, 9), r(null, '2026-03-10'))).toBe(true);
    expect(isDateInRange(d(2026, 3, 11), r(null, '2026-03-10'))).toBe(false);
  });

  it('matches nothing when a complete range is reversed', () => {
    const reversed = r('2026-03-13', '2026-03-10');
    expect(isDateInRange(d(2026, 3, 11), reversed)).toBe(false);
  });
});

describe('nextRangeOnSelect', () => {
  it('starts a new range when there is no selection or the previous one is complete', () => {
    const empty = nextRangeOnSelect(r(null, null), d(2026, 3, 10));
    expect(fmt(empty.range)).toEqual({ start: '2026-03-10', end: null });
    expect(empty.complete).toBe(false);

    const restart = nextRangeOnSelect(r('2026-03-01', '2026-03-05'), d(2026, 3, 10));
    expect(fmt(restart.range)).toEqual({ start: '2026-03-10', end: null });
    expect(restart.complete).toBe(false);
  });

  it('completes the range when the second pick is after the start', () => {
    const result = nextRangeOnSelect(r('2026-03-10', null), d(2026, 3, 14));
    expect(fmt(result.range)).toEqual({ start: '2026-03-10', end: '2026-03-14' });
    expect(result.complete).toBe(true);
  });

  it('swaps the bounds when the second pick is before the start', () => {
    const result = nextRangeOnSelect(r('2026-03-10', null), d(2026, 3, 2));
    expect(fmt(result.range)).toEqual({ start: '2026-03-02', end: '2026-03-10' });
    expect(result.complete).toBe(true);
  });

  it('completes a same-day range', () => {
    const result = nextRangeOnSelect(r('2026-03-10', null), d(2026, 3, 10));
    expect(fmt(result.range)).toEqual({ start: '2026-03-10', end: '2026-03-10' });
    expect(result.complete).toBe(true);
    expect(isSamePlainDate(result.range.start!, result.range.end!)).toBe(true);
  });

  it('walks through a full three-click sequence', () => {
    const first = nextRangeOnSelect(r(null, null), d(2026, 3, 10));
    const second = nextRangeOnSelect(first.range, d(2026, 3, 12));
    const third = nextRangeOnSelect(second.range, d(2026, 4, 1));
    expect(second.complete).toBe(true);
    expect(fmt(third.range)).toEqual({ start: '2026-04-01', end: null });
    expect(third.complete).toBe(false);
  });
});
