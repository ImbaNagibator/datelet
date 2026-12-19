import { describe, expect, it } from 'vitest';
import { createPlainDate } from './civil';
import { DEFAULT_LOCALE, formatPlainDate, getWeekdayLabels, type FormatToken } from './format';

const d = (year: number, month: number, day: number) => createPlainDate(year, month, day);

describe('formatPlainDate', () => {
  it('formats numeric tokens with zero padding where the token asks for it', () => {
    const date = d(2026, 3, 5);
    expect(formatPlainDate(date, 'yyyy-MM-dd')).toBe('2026-03-05');
    expect(formatPlainDate(date, 'dd.MM.yy')).toBe('05.03.26');
    expect(formatPlainDate(date, 'd/M')).toBe('5/3');
    expect(formatPlainDate(date, 'yyyy')).toBe('2026');
  });

  it('pads years to four digits and wraps two-digit years', () => {
    expect(formatPlainDate(d(42, 1, 1), 'yyyy-MM-dd')).toBe('0042-01-01');
    expect(formatPlainDate(d(1999, 12, 31), 'yy')).toBe('99');
    expect(formatPlainDate(d(2005, 6, 7), 'yy')).toBe('05');
  });

  it('formats English month and weekday names', () => {
    const date = d(2026, 3, 5); // Thursday
    expect(formatPlainDate(date, 'EEEE, MMMM d, yyyy')).toBe('Thursday, March 5, 2026');
    expect(formatPlainDate(date, 'EEE')).toBe('Thu');
    expect(formatPlainDate(date, 'EEEEE')).toBe('T');
    expect(formatPlainDate(date, 'MMM d')).toBe('Mar 5');
  });

  it('uses the genitive month form where the locale requires it', () => {
    const date = d(2026, 3, 12); // Thursday
    expect(formatPlainDate(date, 'd MMMM yyyy', { locale: 'ru-RU' })).toBe('12 марта 2026');
    expect(formatPlainDate(date, 'd MMM yyyy', { locale: 'ru-RU' })).toBe('12 мар. 2026');
    expect(formatPlainDate(date, 'EEEE', { locale: 'ru-RU' })).toBe('четверг');
  });

  it('formats other locales through Intl', () => {
    const date = d(2026, 3, 12);
    expect(formatPlainDate(date, 'EEEE, d. MMMM yyyy', { locale: 'de-DE' })).toBe(
      'Donnerstag, 12. März 2026',
    );
    expect(formatPlainDate(date, 'EEEE d MMMM yyyy', { locale: 'fr-FR' })).toBe(
      'jeudi 12 mars 2026',
    );
  });

  it('supports quoted literals and escaped quotes', () => {
    expect(formatPlainDate(d(2026, 3, 12), "d MMMM yyyy 'г.'", { locale: 'ru-RU' })).toBe(
      '12 марта 2026 г.',
    );
    expect(formatPlainDate(d(2026, 3, 12), "'Today is' EEEE")).toBe('Today is Thursday');
    expect(formatPlainDate(d(2026, 3, 12), "yyyy 'is' 'the' 'year'")).toBe('2026 is the year');
    expect(formatPlainDate(d(2026, 3, 12), "'It''s' yyyy")).toBe("It's 2026");
    expect(formatPlainDate(d(2026, 3, 12), "'literal only'")).toBe('literal only');
  });

  it('keeps punctuation and spaces from the pattern', () => {
    expect(formatPlainDate(d(2026, 3, 12), 'yyyy/MM/dd')).toBe('2026/03/12');
    expect(formatPlainDate(d(2026, 3, 12), 'd.M.yyyy')).toBe('12.3.2026');
    expect(formatPlainDate(d(2026, 3, 12), 'yyyy-MM-dd')).toBe('2026-03-12');
  });

  it('rejects unknown tokens and unterminated quotes', () => {
    expect(() => formatPlainDate(d(2026, 3, 12), 'YYYY-MM-dd')).toThrow(RangeError);
    expect(() => formatPlainDate(d(2026, 3, 12), 'HH:mm')).toThrow(RangeError);
    expect(() => formatPlainDate(d(2026, 3, 12), 'yyyy-MM-dd foo')).toThrow(RangeError);
    expect(() => formatPlainDate(d(2026, 3, 12), "d MMMM yyyy 'г.")).toThrow(RangeError);
  });

  it('rejects an invalid locale', () => {
    expect(() => formatPlainDate(d(2026, 3, 12), 'yyyy', { locale: 'not a locale!!' })).toThrow(
      RangeError,
    );
  });

  it('formats every supported token without throwing', () => {
    const tokens: FormatToken[] = [
      'yyyy',
      'yy',
      'MMMM',
      'MMM',
      'MM',
      'M',
      'dd',
      'd',
      'EEEE',
      'EEE',
      'EEEEE',
    ];
    for (const token of tokens) {
      expect(formatPlainDate(d(2024, 2, 29), token)).not.toBe('');
    }
  });

  it('defaults to en-US', () => {
    expect(DEFAULT_LOCALE).toBe('en-US');
    expect(formatPlainDate(d(2026, 3, 12), 'MMMM')).toBe('March');
  });
});

describe('getWeekdayLabels', () => {
  it('returns short labels ordered from Monday by default', () => {
    expect(getWeekdayLabels()).toEqual([
      { weekday: 1, label: 'Mon' },
      { weekday: 2, label: 'Tue' },
      { weekday: 3, label: 'Wed' },
      { weekday: 4, label: 'Thu' },
      { weekday: 5, label: 'Fri' },
      { weekday: 6, label: 'Sat' },
      { weekday: 0, label: 'Sun' },
    ]);
  });

  it('supports Sunday start, long and narrow styles', () => {
    expect(
      getWeekdayLabels({ weekStartsOn: 0, style: 'long' }).map((item) => item.weekday),
    ).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(getWeekdayLabels({ weekStartsOn: 0, style: 'long' })[0]).toEqual({
      weekday: 0,
      label: 'Sunday',
    });
    expect(getWeekdayLabels({ style: 'narrow' }).map((item) => item.label)).toEqual([
      'M',
      'T',
      'W',
      'T',
      'F',
      'S',
      'S',
    ]);
  });

  it('localises labels and keeps the requested order', () => {
    const labels = getWeekdayLabels({ locale: 'ru-RU', weekStartsOn: 1 });
    expect(labels.map((item) => item.weekday)).toEqual([1, 2, 3, 4, 5, 6, 0]);
    expect(labels.map((item) => item.label)).toEqual(['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс']);
  });
});
