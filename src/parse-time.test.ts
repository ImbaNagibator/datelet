import { describe, expect, it } from 'vitest';
import { createPlainDate } from './civil';
import { format, formatPlainDate } from './format';
import { parse, parseDate, parseDateTime, parsePlainDate, parseTime } from './parse';
import { createPlainDateTime, createPlainTime } from './time';

describe('parseTime', () => {
  it('parses 24-hour and single-letter tokens strictly', () => {
    expect(parseTime('14:07', 'HH:mm')).toEqual(createPlainTime(14, 7, 0, 0));
    expect(parseTime('9:5', 'H:m')).toEqual(createPlainTime(9, 5, 0, 0));
    expect(parseTime('09:05', 'H:m')).toEqual(createPlainTime(9, 5, 0, 0));
    expect(parseTime('9:05', 'HH:mm')).toBeNull();
    expect(parseTime('  14:07  ', 'HH:mm')).toEqual(createPlainTime(14, 7, 0, 0));
  });

  it('parses seconds and milliseconds', () => {
    expect(parseTime('14:07:09.250', 'HH:mm:ss.SSS')).toEqual(createPlainTime(14, 7, 9, 250));
    expect(parseTime('14:07:09', 'HH:mm:ss')).toEqual(createPlainTime(14, 7, 9, 0));
    expect(parseTime('7:5', 'm:s')).toEqual(createPlainTime(0, 7, 5, 0));
    expect(parseTime('07:05:03', 'm:s')).toBeNull();
  });

  it('returns null for impossible times and out-of-range components', () => {
    expect(parseTime('24:00', 'HH:mm')).toBeNull();
    expect(parseTime('12:60', 'HH:mm')).toBeNull();
    expect(parseTime('12:00:60', 'HH:mm:ss')).toBeNull();
    expect(parseTime('00:00:00.1000', 'HH:mm:ss.SSS')).toBeNull();
    expect(parseTime('abc', 'HH:mm')).toBeNull();
    expect(parseTime('', 'HH:mm')).toBeNull();
    expect(parseTime('14-07', 'HH:mm')).toBeNull();
  });

  it('converts 12-hour clocks with an English day period', () => {
    expect(parseTime('2:07 PM', 'h:mm a')).toEqual(createPlainTime(14, 7, 0, 0));
    expect(parseTime('2:07 pm', 'h:mm a')).toEqual(createPlainTime(14, 7, 0, 0));
    expect(parseTime('02:07 AM', 'hh:mm a')).toEqual(createPlainTime(2, 7, 0, 0));
    expect(parseTime('12:00 AM', 'hh:mm a')).toEqual(createPlainTime(0, 0, 0, 0));
    expect(parseTime('12:00 PM', 'hh:mm a')).toEqual(createPlainTime(12, 0, 0, 0));
    expect(parseTime('13:00 PM', 'hh:mm a')).toBeNull();
    expect(parseTime('0:00 AM', 'h:mm a')).toBeNull();
    expect(parseTime('2:07', 'h:mm a')).toBeNull();
  });

  it('keeps 12-hour values literal when no day period is present', () => {
    expect(parseTime('02:07', 'hh:mm')).toEqual(createPlainTime(2, 7, 0, 0));
    expect(parseTime('12:07', 'hh:mm')).toEqual(createPlainTime(12, 7, 0, 0));
  });

  it('round-trips localized day periods without bundled locale strings', () => {
    const time = createPlainTime(14, 7, 0, 0);
    for (const locale of ['en-US', 'ru-RU']) {
      const formatted = format(time, 'hh:mm a', { locale });
      expect(parseTime(formatted, 'hh:mm a', { locale })).toEqual(time);
    }
  });

  it('allows patterns with only a subset of time tokens', () => {
    expect(parseTime('07', 'mm')).toEqual(createPlainTime(0, 7, 0, 0));
    expect(parseTime('09', 'HH')).toEqual(createPlainTime(9, 0, 0, 0));
  });

  it('rejects date patterns and invalid time patterns', () => {
    expect(() => parseTime('2026-03-12', 'yyyy-MM-dd')).toThrow(RangeError);
    expect(() => parseTime('09:07', 'HH HH')).toThrow(/repeats the hour token/);
    expect(() => parseTime('09:07', 'HH hh')).toThrow(/repeats the hour token/);
    expect(() => parseTime('09:07', 'mm mm')).toThrow(/repeats the minute token/);
    expect(() => parseTime('09:07', 'HH:mm a')).toThrow(/24-hour token/);
    expect(() => parseTime('PM', 'a')).toThrow(/without an hour token/);
    expect(() => parseTime('09:07', 'HH:mm', { locale: 'not a locale!!' })).toThrow(RangeError);
  });
});

describe('parseDate, parseDateTime and parse', () => {
  it('parse returns the natural value for each pattern kind', () => {
    expect(parse('2026-03-12', 'yyyy-MM-dd')).toEqual(createPlainDate(2026, 3, 12));
    expect(parse('14:07', 'HH:mm')).toEqual(createPlainTime(14, 7, 0, 0));
    expect(parse('2026-03-12 14:07', 'yyyy-MM-dd HH:mm')).toEqual(
      createPlainDateTime(2026, 3, 12, 14, 7, 0, 0),
    );
    expect(parse('nope', 'HH:mm')).toBeNull();
  });

  it('parses localized date-times and round-trips them with format', () => {
    const value = parse('12 марта 2026 14:07', 'd MMMM yyyy HH:mm', { locale: 'ru-RU' });
    expect(value).toEqual(createPlainDateTime(2026, 3, 12, 14, 7, 0, 0));

    const datetime = createPlainDateTime(2026, 3, 12, 14, 7, 0, 0);
    const cases: Array<[string, string]> = [
      ['en-US', "EEEE, MMMM d, yyyy 'at' h:mm a"],
      ['en-US', 'yyyy-MM-dd HH:mm'],
      ['ru-RU', "EEEE, d MMMM yyyy 'г.' HH:mm:ss"],
      ['de-DE', 'EEEE, d. MMMM yyyy HH:mm'],
      ['fr-FR', 'EEEE d MMMM yyyy HH:mm'],
    ];
    for (const [locale, pattern] of cases) {
      const formatted = format(datetime, pattern, { locale });
      expect(parse(formatted, pattern, { locale })).toEqual(datetime);
    }

    const precise = createPlainDateTime(2026, 3, 12, 14, 7, 9, 250);
    expect(parse(format(precise, 'yyyy-MM-dd HH:mm:ss.SSS'), 'yyyy-MM-dd HH:mm:ss.SSS')).toEqual(
      precise,
    );
  });

  it('parseDateTime fills midnight when the pattern has no time tokens', () => {
    expect(parseDateTime('2026-03-12', 'yyyy-MM-dd')).toEqual(
      createPlainDateTime(2026, 3, 12, 0, 0, 0, 0),
    );
    expect(parseDateTime('12.03.2026 09:30', 'dd.MM.yyyy HH:mm')).toEqual(
      createPlainDateTime(2026, 3, 12, 9, 30, 0, 0),
    );
    expect(parseDateTime('31.02.2026 09:30', 'dd.MM.yyyy HH:mm')).toBeNull();
    expect(parseDateTime('12.03.2026 25:30', 'dd.MM.yyyy HH:mm')).toBeNull();
    expect(() => parseDateTime('12:30', 'HH:mm')).toThrow(RangeError);
    expect(() => parseDateTime('2026-03-12', 'yyyy-MM')).toThrow(/year, a month and a day/);
  });

  it('parseDate delegates to date-only patterns and rejects time tokens', () => {
    expect(parseDate('2026-03-12', 'yyyy-MM-dd')).toEqual(createPlainDate(2026, 3, 12));
    expect(parseDate('2026-03-12', 'yyyy-MM-dd')).toEqual(
      parsePlainDate('2026-03-12', 'yyyy-MM-dd'),
    );
    expect(() => parseDate('12:00', 'HH:mm')).toThrow(RangeError);
    expect(() => parsePlainDate('2026-03-12 14:07', 'yyyy-MM-dd HH:mm')).toThrow(RangeError);
  });

  it('rejects a pattern that consists only of literals', () => {
    expect(() => parse('---', '---')).toThrow(/must contain date or time tokens/);
  });

  it('still validates weekdays as text and ignores them for the value', () => {
    expect(parseDateTime('Thursday, 12 March 2026 2:07 PM', 'EEEE, d MMMM yyyy h:mm a')).toEqual(
      createPlainDateTime(2026, 3, 12, 14, 7, 0, 0),
    );
    expect(parseDateTime('Funday, 12 March 2026 2:07 PM', 'EEEE, d MMMM yyyy h:mm a')).toBeNull();
  });

  it('parsePlainDate keeps formatting round-trips for date patterns', () => {
    const date = createPlainDate(2026, 3, 12);
    const text = formatPlainDate(date, "EEEE, d MMMM yyyy 'г.'", { locale: 'ru-RU' });
    expect(parsePlainDate(text, "EEEE, d MMMM yyyy 'г.'", { locale: 'ru-RU' })).toEqual(date);
  });
});
