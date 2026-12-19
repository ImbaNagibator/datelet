import { describe, expect, it } from 'vitest';
import {
  addHours,
  addMinutes,
  addSeconds,
  comparePlainTime,
  createPlainDateTime,
  createPlainTime,
  fromISODateTimeString,
  fromISOTimeString,
  isSamePlainTime,
  isValidPlainDateTime,
  isValidPlainTime,
  toISODateTimeString,
  toISOTimeString,
} from './time';

describe('PlainTime', () => {
  it('creates validated times and defaults smaller units to zero', () => {
    expect(createPlainTime(9, 30)).toEqual({ hour: 9, minute: 30, second: 0, millisecond: 0 });
    expect(createPlainTime(23, 59, 59, 999)).toEqual({
      hour: 23,
      minute: 59,
      second: 59,
      millisecond: 999,
    });
    expect(isValidPlainTime(createPlainTime(0, 0))).toBe(true);
    expect(isValidPlainTime({ hour: 12, minute: 30 })).toBe(true);
    expect(isValidPlainTime({ hour: 12, minute: 30, second: 15, millisecond: 5 })).toBe(true);
  });

  it('rejects out-of-range and non-integer components', () => {
    expect(() => createPlainTime(24)).toThrow(RangeError);
    expect(() => createPlainTime(-1)).toThrow(/Hour must be between 0 and 23/);
    expect(() => createPlainTime(12, 60)).toThrow(/Minute must be between 0 and 59/);
    expect(() => createPlainTime(12, 0, 60)).toThrow(/Second must be between 0 and 59/);
    expect(() => createPlainTime(12, 0, 0, 1000)).toThrow(/Millisecond must be between 0 and 999/);
    expect(() => createPlainTime(1.5)).toThrow(/integer/);
    expect(isValidPlainTime({ hour: 24, minute: 0 })).toBe(false);
    expect(isValidPlainTime({ hour: 12, minute: 60 })).toBe(false);
    expect(isValidPlainTime({ hour: 12, minute: 0, second: 60 })).toBe(false);
    expect(isValidPlainTime({ hour: 12, minute: 0, millisecond: 1000 })).toBe(false);
    expect(isValidPlainTime({ hour: Number.NaN, minute: 0 })).toBe(false);
  });

  it('compares and checks equality across all components', () => {
    const base = createPlainTime(10, 0, 0, 0);
    expect(comparePlainTime(base, createPlainTime(11, 0, 0, 0))).toBeLessThan(0);
    expect(comparePlainTime(createPlainTime(10, 1), base)).toBeGreaterThan(0);
    expect(comparePlainTime(createPlainTime(10, 0, 1), base)).toBeGreaterThan(0);
    expect(comparePlainTime(createPlainTime(10, 0, 0, 1), base)).toBeGreaterThan(0);
    expect(comparePlainTime(base, createPlainTime(10, 0, 0, 0))).toBe(0);
    expect(comparePlainTime({ hour: 10, minute: 0 }, base)).toBe(0);
    expect(isSamePlainTime(base, { hour: 10, minute: 0 })).toBe(true);
    expect(isSamePlainTime(base, createPlainTime(10, 0, 1))).toBe(false);
  });

  it('adds hours, minutes and seconds with wrap-around', () => {
    const time = createPlainTime(23, 30, 45, 500);
    expect(addHours(time, 2)).toEqual(createPlainTime(1, 30, 45, 500));
    expect(addHours(time, -24)).toEqual(time);
    expect(addHours(time, 25)).toEqual(createPlainTime(0, 30, 45, 500));
    expect(addMinutes(time, 45)).toEqual(createPlainTime(0, 15, 45, 500));
    expect(addMinutes(time, -1500)).toEqual(createPlainTime(22, 30, 45, 500));
    expect(addSeconds(time, 15)).toEqual(createPlainTime(23, 31, 0, 500));
    expect(addSeconds(time, -45)).toEqual(createPlainTime(23, 30, 0, 500));
    expect(() => addHours(time, 1.5)).toThrow(/integer/);
    expect(() => addMinutes(time, 0.5)).toThrow(/integer/);
    expect(() => addSeconds(time, Number.NaN)).toThrow(/integer/);
  });

  it('formats ISO time strings with configurable precision', () => {
    const time = createPlainTime(9, 5, 7, 42);
    expect(toISOTimeString(time)).toBe('09:05:07');
    expect(toISOTimeString(time, { precision: 'minute' })).toBe('09:05');
    expect(toISOTimeString(time, { precision: 'second' })).toBe('09:05:07');
    expect(toISOTimeString(time, { precision: 'millisecond' })).toBe('09:05:07.042');
    expect(toISOTimeString({ hour: 23, minute: 59 }, { precision: 'millisecond' })).toBe(
      '23:59:00.000',
    );
  });

  it('strictly parses ISO time strings', () => {
    expect(fromISOTimeString('09:05')).toEqual(createPlainTime(9, 5, 0, 0));
    expect(fromISOTimeString('09:05:07')).toEqual(createPlainTime(9, 5, 7, 0));
    expect(fromISOTimeString('09:05:07.042')).toEqual(createPlainTime(9, 5, 7, 42));
    expect(fromISOTimeString('9:05')).toBeNull();
    expect(fromISOTimeString('24:00')).toBeNull();
    expect(fromISOTimeString('09:60')).toBeNull();
    expect(fromISOTimeString('09:05:60')).toBeNull();
    expect(fromISOTimeString('09:05:07.42')).toBeNull();
    expect(fromISOTimeString('09:05:07Z')).toBeNull();
    expect(fromISOTimeString('')).toBeNull();
  });
});

describe('PlainDateTime', () => {
  it('creates validated date-times and defaults time components to zero', () => {
    expect(createPlainDateTime(2026, 3, 12)).toEqual({
      year: 2026,
      month: 3,
      day: 12,
      hour: 0,
      minute: 0,
      second: 0,
      millisecond: 0,
    });
    const value = createPlainDateTime(2026, 3, 12, 14, 7, 9, 250);
    expect(isValidPlainDateTime(value)).toBe(true);
    expect(isValidPlainDateTime({ year: 2026, month: 3, day: 12, hour: 14, minute: 7 })).toBe(true);
  });

  it('rejects invalid dates and invalid times', () => {
    expect(() => createPlainDateTime(2026, 2, 30, 10, 0)).toThrow(RangeError);
    expect(() => createPlainDateTime(2026, 2, 28, 24, 0)).toThrow(RangeError);
    expect(isValidPlainDateTime({ year: 2026, month: 2, day: 30, hour: 10, minute: 0 })).toBe(
      false,
    );
    expect(isValidPlainDateTime({ year: 2026, month: 2, day: 28, hour: 10, minute: 60 })).toBe(
      false,
    );
  });

  it('formats and parses ISO date-time strings', () => {
    const value = createPlainDateTime(2026, 3, 12, 14, 7, 9, 250);
    expect(toISODateTimeString(value)).toBe('2026-03-12T14:07:09');
    expect(toISODateTimeString(value, { precision: 'minute' })).toBe('2026-03-12T14:07');
    expect(toISODateTimeString(value, { precision: 'millisecond' })).toBe(
      '2026-03-12T14:07:09.250',
    );
    expect(fromISODateTimeString('2026-03-12T14:07')).toEqual(
      createPlainDateTime(2026, 3, 12, 14, 7),
    );
    expect(fromISODateTimeString('2026-03-12T14:07:09')).toEqual(
      createPlainDateTime(2026, 3, 12, 14, 7, 9, 0),
    );
    expect(fromISODateTimeString('2026-03-12T14:07:09.250')).toEqual(value);
    expect(fromISODateTimeString('2026-02-30T10:00')).toBeNull();
    expect(fromISODateTimeString('2026-03-12 10:00')).toBeNull();
    expect(fromISODateTimeString('2026-03-12T25:00')).toBeNull();
    expect(fromISODateTimeString('not a datetime')).toBeNull();
    expect(fromISODateTimeString('')).toBeNull();
  });
});
