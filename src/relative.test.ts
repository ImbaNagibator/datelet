import { describe, expect, it } from 'vitest';
import { createPlainDate } from './civil';
import { formatRelativeTime } from './relative';
import { createPlainDateTime } from './time';

const d = (year: number, month: number, day: number) => createPlainDate(year, month, day);

describe('formatRelativeTime', () => {
  const base = d(2026, 3, 12);

  it('formats date-only values in every common unit', () => {
    expect(formatRelativeTime(base, { base })).toBe('today');
    expect(formatRelativeTime(d(2026, 3, 13), { base })).toBe('tomorrow');
    expect(formatRelativeTime(d(2026, 3, 11), { base })).toBe('yesterday');
    expect(formatRelativeTime(d(2026, 3, 17), { base })).toBe('in 5 days');
    expect(formatRelativeTime(d(2026, 3, 29), { base })).toBe('in 2 weeks');
    expect(formatRelativeTime(d(2026, 5, 11), { base })).toBe('in 2 months');
    expect(formatRelativeTime(d(2027, 4, 16), { base })).toBe('next year');
    expect(formatRelativeTime(d(2025, 3, 12), { base })).toBe('last year');
  });

  it('localises through Intl without bundled strings', () => {
    expect(formatRelativeTime(d(2026, 3, 11), { base, locale: 'ru-RU' })).toBe('вчера');
    expect(formatRelativeTime(base, { base, locale: 'ru-RU' })).toBe('сегодня');
    expect(formatRelativeTime(d(2026, 3, 13), { base, locale: 'ru-RU' })).toBe('завтра');
    expect(formatRelativeTime(d(2026, 3, 17), { base, locale: 'de-DE' })).toBe('in 5 Tagen');
  });

  it('supports numeric and style options', () => {
    expect(formatRelativeTime(base, { base, numeric: 'always' })).toBe('in 0 days');
    expect(formatRelativeTime(d(2026, 3, 14), { base, numeric: 'always' })).toBe('in 2 days');
    expect(formatRelativeTime(d(2026, 3, 14), { base, style: 'short' })).toBe('in 2 days');
    expect(formatRelativeTime(d(2026, 3, 14), { base, style: 'narrow' })).toBe('in 2d');
  });

  it('ignores the time of a date-time base when the target is a civil date', () => {
    const baseWithTime = createPlainDateTime(2026, 3, 12, 23, 30);
    expect(formatRelativeTime(base, { base: baseWithTime })).toBe('today');
    expect(formatRelativeTime(d(2026, 3, 13), { base: baseWithTime })).toBe('tomorrow');
  });

  it('formats date-times in seconds, minutes, hours and days', () => {
    const now = createPlainDateTime(2026, 3, 12, 10, 0, 0, 0);
    expect(formatRelativeTime(now, { base: now })).toBe('now');
    expect(formatRelativeTime(createPlainDateTime(2026, 3, 12, 10, 0, 30), { base: now })).toBe(
      'in 30 seconds',
    );
    expect(formatRelativeTime(createPlainDateTime(2026, 3, 12, 9, 59, 15), { base: now })).toBe(
      '45 seconds ago',
    );
    expect(formatRelativeTime(createPlainDateTime(2026, 3, 12, 10, 5), { base: now })).toBe(
      'in 5 minutes',
    );
    expect(formatRelativeTime(createPlainDateTime(2026, 3, 12, 9, 0), { base: now })).toBe(
      '1 hour ago',
    );
    expect(formatRelativeTime(createPlainDateTime(2026, 3, 14, 10, 0), { base: now })).toBe(
      'in 2 days',
    );
    expect(
      formatRelativeTime(createPlainDateTime(2026, 3, 12, 10, 5), { base: now, locale: 'ru-RU' }),
    ).toBe('через 5 минут');
  });

  it('accepts plain objects without second or millisecond fields', () => {
    const now = { year: 2026, month: 3, day: 12, hour: 10, minute: 0 };
    expect(formatRelativeTime({ ...now, minute: 5 }, { base: now })).toBe('in 5 minutes');
  });

  it('defaults the base to the current local time', () => {
    const now = new Date();
    const target = createPlainDateTime(
      now.getFullYear(),
      now.getMonth() + 1,
      now.getDate(),
      now.getHours(),
      now.getMinutes(),
    );
    expect(formatRelativeTime(target)).toMatch(/^(now|\d+ seconds ago|in \d+ seconds)$/);
    expect(typeof formatRelativeTime(d(2026, 3, 12))).toBe('string');
  });

  it('rejects an invalid locale', () => {
    expect(() => formatRelativeTime(base, { base, locale: 'not a locale!!' })).toThrow(RangeError);
  });
});
