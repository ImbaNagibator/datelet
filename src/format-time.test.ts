import { describe, expect, it } from 'vitest';
import { createPlainDate } from './civil';
import {
  DEFAULT_LOCALE,
  format,
  formatLocalized,
  formatPlainDate,
  getDayPeriodName,
} from './format';
import { createPlainDateTime, createPlainTime } from './time';

const normalizeSpaces = (value: string) => value.replace(/[\u202f\u00a0]/g, ' ');

describe('format with time tokens', () => {
  const time = createPlainTime(14, 7, 9, 250);

  it('formats time tokens with zero padding where the token asks for it', () => {
    expect(format(time, 'HH:mm:ss.SSS')).toBe('14:07:09.250');
    expect(format(time, 'H:m:s')).toBe('14:7:9');
    expect(format(time, 'mm:ss')).toBe('07:09');
  });

  it('supports 12-hour tokens and day period', () => {
    expect(format(time, 'hh:mm a')).toBe('02:07 PM');
    expect(format(time, 'h:mm a')).toBe('2:07 PM');
    expect(format(createPlainTime(0, 5), 'hh:mm a')).toBe('12:05 AM');
    expect(format(createPlainTime(12, 5), 'hh:mm a')).toBe('12:05 PM');
    expect(format(createPlainTime(9, 5), 'H h HH hh')).toBe('9 9 09 09');
  });

  it('defaults missing seconds and milliseconds to zero and accepts plain objects', () => {
    expect(format({ hour: 9, minute: 5 }, 'HH:mm:ss.SSS')).toBe('09:05:00.000');
    expect(format({ hour: 9, minute: 5, second: 7 }, 'HH:mm:ss.SSS')).toBe('09:05:07.000');
    expect(format({ hour: 9, minute: 5, millisecond: 42 }, 'HH:mm:ss.SSS')).toBe('09:05:00.042');
  });

  it('formats a date-time with date and time tokens together', () => {
    const datetime = createPlainDateTime(2026, 3, 12, 14, 7, 0);
    expect(format(datetime, "d MMMM yyyy 'в' HH:mm", { locale: 'ru-RU' })).toBe(
      '12 марта 2026 в 14:07',
    );
    expect(format(datetime, 'EEEE, MMMM d, yyyy h:mm a')).toBe('Thursday, March 12, 2026 2:07 PM');
    expect(format({ ...datetime, second: 5, millisecond: 9 }, 'yyyy-MM-dd HH:mm:ss.SSS')).toBe(
      '2026-03-12 14:07:05.009',
    );
  });

  it('uses the locale day-period marker for the a token', () => {
    expect(DEFAULT_LOCALE).toBe('en-US');
    expect(format(time, 'a')).toBe('PM');
    expect(format(createPlainTime(9, 0), 'a')).toBe('AM');
    expect(format(time, 'a')).toBe(getDayPeriodName('en-US', 14));
    expect(format(time, 'a', { locale: 'ru-RU' })).toBe(getDayPeriodName('ru-RU', 14));
  });

  it('accepts Temporal-shaped plain objects', () => {
    const temporalLike = { year: 2026, month: 3, day: 12 };
    expect(format(temporalLike, 'd MMMM yyyy', { locale: 'ru-RU' })).toBe('12 марта 2026');
  });

  it('rejects date tokens on a time-only value and time tokens on a date-only value', () => {
    expect(() => format(createPlainTime(9, 30), 'yyyy-MM-dd')).toThrow(RangeError);
    expect(() => format(createPlainTime(9, 30), 'd MMMM')).toThrow(/needs date components/);
    expect(() => format(createPlainDate(2026, 3, 12), 'HH:mm')).toThrow(/needs time components/);
    expect(() => formatPlainDate(createPlainDate(2026, 3, 12), 'h a')).toThrow(
      /needs time components/,
    );
  });

  it('rejects an invalid locale even for numeric patterns', () => {
    expect(() => format(time, 'HH', { locale: 'not a locale!!' })).toThrow(RangeError);
    expect(() => format(createPlainTime(9, 30), 'a', { locale: 'not a locale!!' })).toThrow(
      RangeError,
    );
  });
});

describe('formatLocalized', () => {
  it('formats dates with Intl date styles per locale', () => {
    const date = createPlainDate(2026, 3, 12);
    expect(formatLocalized(date, { locale: 'en-US', dateStyle: 'long' })).toBe('March 12, 2026');
    expect(formatLocalized(date, { locale: 'en-US' })).toBe('Mar 12, 2026');
    expect(formatLocalized(date, { locale: 'ru-RU', dateStyle: 'long' })).toBe('12 марта 2026 г.');
    expect(formatLocalized(date, { locale: 'en-US', dateStyle: 'short' })).toMatch(/^3\/12\/26$/);
  });

  it('formats times and date-times with time styles', () => {
    const time = createPlainTime(14, 7);
    expect(normalizeSpaces(formatLocalized(time, { locale: 'en-US', timeStyle: 'short' }))).toBe(
      '2:07 PM',
    );
    const datetime = createPlainDateTime(2026, 3, 12, 14, 7);
    expect(
      normalizeSpaces(
        formatLocalized(datetime, {
          locale: 'en-US',
          dateStyle: 'medium',
          timeStyle: 'short',
        }),
      ),
    ).toBe('Mar 12, 2026, 2:07 PM');
  });

  it('rejects styles the value cannot satisfy and invalid locales', () => {
    expect(() =>
      formatLocalized(createPlainTime(9, 0), { locale: 'en-US', dateStyle: 'medium' }),
    ).toThrow(/date components/);
    expect(() => formatLocalized(createPlainTime(9, 0))).toThrow(/date components/);
    expect(() =>
      formatLocalized(createPlainDate(2026, 3, 12), { locale: 'en-US', timeStyle: 'short' }),
    ).toThrow(/time components/);
    expect(() =>
      formatLocalized(createPlainDate(2026, 3, 12), { locale: 'not a locale!!' }),
    ).toThrow(RangeError);
    // Repeated calls hit the formatter cache and still format correctly.
    expect(
      formatLocalized(createPlainDate(2026, 3, 12), { locale: 'en-US', dateStyle: 'long' }),
    ).toBe('March 12, 2026');
  });
});
